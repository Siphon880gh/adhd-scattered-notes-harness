<?php
declare(strict_types=1);

function app_root(): string
{
    return dirname(__DIR__);
}

function e(?string $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Folder whose images a note may embed. Empty until index.php sets it.
 * Pass a string to set; pass nothing to read.
 */
function note_image_root(?string $set = null): string
{
    static $root = '';
    if ($set !== null) {
        $root = $set;
    }

    return $root;
}

/** `inputs/{folder}` when that project directory exists. */
function note_image_root_for_folder(string $folder): string
{
    $folder = basename(str_replace('\\', '/', trim($folder)));
    if ($folder === '' || $folder === '.' || $folder === '..') {
        return '';
    }
    if (!is_dir(input_dir($folder))) {
        return '';
    }

    return 'inputs/' . $folder;
}

/**
 * Note text with links and photos.
 * Markdown images `![alt](file.png)` and Obsidian embeds `![[file.png]]`
 * become pictures. http(s) URLs and markdown links stay anchors.
 * The rest of the text stays escaped.
 */
function linkify_note(string $text, ?string $imageRoot = null): string
{
    if ($imageRoot === null) {
        $imageRoot = note_image_root();
    }
    $pattern = '/!\[\[([^\]\n|#]+)(?:#[^\]\n|]+)?(?:\|([^\]\n]*))?\]\]|!\[([^\]\n]*)\]\(([^)\n]+)\)|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(?<![\w\/])(https?:\/\/[^\s<]+)/u';
    if (!preg_match_all($pattern, $text, $matches, PREG_OFFSET_CAPTURE)) {
        return e($text);
    }

    $out = '';
    $offset = 0;
    $length = strlen($text);
    foreach ($matches[0] as $i => $full) {
        $start = $full[1];
        $raw = $full[0];
        $rawTail = '';
        if ($start < $offset) {
            continue;
        }
        $end = $start + strlen($raw);
        $obsidianPath = (string) ($matches[1][$i][0] ?? '');
        $markdownImageSrc = (string) ($matches[4][$i][0] ?? '');
        if ($obsidianPath !== '' || $markdownImageSrc !== '') {
            $srcRaw = $obsidianPath !== '' ? $obsidianPath : $markdownImageSrc;
            $altRaw = $obsidianPath !== ''
                ? (string) ($matches[2][$i][0] ?? '')
                : (string) ($matches[3][$i][0] ?? '');
            $alt = note_image_caption($altRaw);
            $src = note_image_src($srcRaw, $imageRoot);
            $out .= e(substr($text, $offset, $start - $offset));
            if ($src === '') {
                $out .= e($raw);
            } else {
                $out .= note_image_html($src, $alt);
            }
            $offset = $end;
            continue;
        }
        $isMarkdown = ($matches[6][$i][0] ?? '') !== '';
        if ($isMarkdown) {
            $url = (string) $matches[6][$i][0];
            $label = linkify_note_label((string) $matches[5][$i][0]);
            $mark = '';
            if ($start >= 2 && substr($text, $start - 2, 2) === '**' && substr($text, $end, 2) === '**') {
                $mark = '**';
            } elseif ($start >= 2 && substr($text, $start - 2, 2) === '__' && substr($text, $end, 2) === '__') {
                $mark = '__';
            }
            if ($mark !== '') {
                $start -= 2;
                $end += 2;
            }
        } else {
            $url = (string) $matches[7][$i][0];
            [$url, $tail] = linkify_note_trim_url($url);
            $end = $start + strlen($url);
            $rawTail = substr($text, $end, strlen($tail));
            $label = $url;
        }
        if ($start > $length) {
            break;
        }
        $safe = linkify_note_url($url);
        $out .= e(substr($text, $offset, $start - $offset));
        if ($safe === '') {
            $out .= e(substr($text, $start, $end - $start));
        } else {
            $out .= '<a class="note-link" href="' . e($safe) . '" target="_blank" rel="noopener noreferrer">' . e($label !== '' ? $label : $safe) . '</a>';
        }
        if (!$isMarkdown && $rawTail !== '') {
            $out .= e($rawTail);
            $end += strlen($rawTail);
        }
        $offset = $end;
    }
    $out .= e(substr($text, $offset));

    return $out;
}

/** Obsidian `|640` and `|640x480` are size hints, not captions. */
function note_image_caption(string $alt): string
{
    $alt = trim($alt);
    if ($alt === '' || preg_match('/^\d+(?:x\d+)?$/i', $alt) === 1) {
        return '';
    }

    return linkify_note_label($alt);
}

function note_image_html(string $src, string $alt): string
{
    $label = $alt !== '' ? $alt : 'photo';

    $html = '<span class="note-figure">';
    $html .= '<button type="button" class="note-image-btn" data-note-image data-full-src="' . e($src) . '" aria-label="' . e('View larger: ' . $label) . '">';
    $html .= '<img class="note-image" src="' . e($src) . '" alt="' . e($alt !== '' ? $alt : 'Photo') . '">';
    $html .= '</button>';
    if ($alt !== '') {
        $html .= '<span class="note-image-caption">' . e($alt) . '</span>';
    }
    $html .= '</span>';

    return $html;
}

/**
 * Public http(s) image, or a relative file under the project folder.
 * Rejects other schemes and any path that leaves that folder.
 */
function note_image_src(string $raw, string $imageRoot): string
{
    $raw = trim($raw);
    if ($raw === '') {
        return '';
    }
    if ($raw[0] === '<' && substr($raw, -1) === '>') {
        $raw = trim(substr($raw, 1, -1));
    }
    if (preg_match('/^(.*?)\s+(["\']).*?\2\s*$/u', $raw, $title) === 1) {
        $raw = trim((string) $title[1]);
    }
    if (preg_match('#^https?://#i', $raw) === 1) {
        return linkify_note_url($raw);
    }

    $raw = str_replace('\\', '/', $raw);
    if (strpos($raw, "\0") !== false || preg_match('#(^|/)\.\.(/|$)#', $raw) === 1) {
        return '';
    }
    if ($raw[0] === '/' || preg_match('#^[a-zA-Z][a-zA-Z0-9+.-]*:#', $raw) === 1) {
        return '';
    }
    $raw = preg_replace('#^\./+#', '', $raw) ?? $raw;
    if (preg_match('/\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i', $raw) !== 1) {
        return '';
    }

    $segments = note_image_path_segments($raw);
    $rootSegments = note_image_path_segments(trim(str_replace('\\', '/', $imageRoot), '/'));
    if ($segments === [] || $rootSegments === []) {
        return '';
    }

    return implode('/', $rootSegments) . '/' . implode('/', $segments);
}

/**
 * @return list<string>
 */
function note_image_path_segments(string $path): array
{
    if ($path === '') {
        return [];
    }
    $segments = [];
    foreach (explode('/', $path) as $segment) {
        if ($segment === '' || $segment === '.' || $segment === '..') {
            return [];
        }
        $segments[] = rawurlencode($segment);
    }

    return $segments;
}

/**
 * Opening paragraph is the sentence a person reads first when a blank line follows it.
 *
 * @return array{lead: string, previewRest: string, truncate: bool}
 */
function note_reading_parts(string $body): array
{
    $body = str_replace(["\r\n", "\r"], "\n", $body);
    $lead = '';
    $rest = trim($body);
    if (preg_match("/^(.*?)\n[ \t]*\n(.*)$/s", $body, $parts) === 1) {
        $maybeLead = trim($parts[1]);
        $maybeRest = trim($parts[2]);
        if ($maybeLead !== '' && $maybeRest !== '') {
            $lead = $maybeLead;
            $rest = $maybeRest;
        }
    }

    $lines = $rest === '' ? [] : explode("\n", $rest);
    $limit = 3;
    $truncate = count($lines) > $limit;
    $previewRest = $truncate ? implode("\n", array_slice($lines, 0, $limit)) : $rest;
    if ($lead === '') {
        $all = trim($body) === '' ? [] : explode("\n", trim($body));
        $truncate = count($all) > $limit;
        $previewRest = $truncate ? implode("\n", array_slice($all, 0, $limit)) : trim($body);
    }

    return [
        'lead' => $lead,
        'previewRest' => $previewRest,
        'truncate' => $truncate,
    ];
}

function linkify_note_label(string $label): string
{
    $label = trim($label);
    $previous = null;
    while ($previous !== $label) {
        $previous = $label;
        $stripped = preg_replace('/^(\*\*|__|\*|_)(.+)\1$/u', '$2', $label);
        $label = trim(is_string($stripped) ? $stripped : $label);
    }

    return $label;
}

/**
 * @return array{0: string, 1: string}
 */
function linkify_note_trim_url(string $url): array
{
    $tail = '';
    while ($url !== '' && preg_match('/[.,;:!?\'"\]}>]$/u', $url) === 1) {
        $tail = substr($url, -1) . $tail;
        $url = substr($url, 0, -1);
    }
    while ($url !== '' && substr($url, -1) === ')' && substr_count($url, ')') > substr_count($url, '(')) {
        $tail = ')' . $tail;
        $url = substr($url, 0, -1);
    }

    return [$url, $tail];
}

function linkify_note_url(string $url): string
{
    $url = trim($url);
    $parts = parse_url($url);
    if (!is_array($parts)) {
        return '';
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    if (($scheme !== 'http' && $scheme !== 'https') || ($parts['host'] ?? '') === '') {
        return '';
    }

    return $url;
}

/** Cache-bust local asset URLs with ?t=filemtime. */
function asset_url(string $relativePath): string
{
    $relativePath = ltrim($relativePath, '/');
    $fullPath = app_root() . '/' . $relativePath;
    $t = is_file($fullPath) ? (string) filemtime($fullPath) : (string) time();

    return $relativePath . '?t=' . rawurlencode($t);
}

function normalize_phase(int $phase): int
{
    return ($phase === 2 || $phase === 3) ? $phase : 1;
}

function app_config_path(): string
{
    return app_root() . '/app.config.json';
}

/**
 * Folder names directly under inputs/. These are separate projects.
 *
 * @return list<string>
 */
function list_input_projects(): array
{
    $root = app_root() . '/inputs';
    if (!is_dir($root)) {
        return [];
    }

    $names = [];
    foreach (scandir($root) ?: [] as $name) {
        if ($name === '.' || $name === '..' || (isset($name[0]) && $name[0] === '.')) {
            continue;
        }
        if (is_dir($root . '/' . $name)) {
            $names[] = $name;
        }
    }

    natcasesort($names);

    return array_values($names);
}

/**
 * Phase to use the first time a project is opened and nothing has remembered it.
 * Phase 2 once phase2.json exists. Tags and filterLayout are written in Phase 2,
 * so they do not mean review is locked. Phase 3 is only the phase stored in
 * app.config.json after the user advances.
 */
function infer_project_phase(string $folder): int
{
    $dir = input_dir($folder);
    if (!is_dir($dir)) {
        return 1;
    }
    $phase2 = load_json_file(artifact_path($dir, 'phase2.json'));
    if (!is_array($phase2)) {
        return 1;
    }

    return 2;
}

/**
 * @param mixed $raw
 * @return array<string, array{phase: int}>
 */
function normalize_project_registry($raw): array
{
    if (!is_array($raw)) {
        return [];
    }
    $out = [];
    foreach ($raw as $name => $row) {
        $name = basename(str_replace('\\', '/', trim((string) $name)));
        if ($name === '' || $name === '.' || $name === '..') {
            continue;
        }
        $phase = 1;
        if (is_array($row) && isset($row['phase'])) {
            $phase = (int) $row['phase'];
        } elseif (is_numeric($row)) {
            $phase = (int) $row;
        }
        $out[$name] = ['phase' => normalize_phase($phase)];
    }
    ksort($out, SORT_NATURAL | SORT_FLAG_CASE);

    return $out;
}

/**
 * @return array{inputFolder: string, phase: int, projects: array<string, array{phase: int}>}
 */
function load_config(): array
{
    $path = app_config_path();
    $defaults = ['inputFolder' => '', 'phase' => 1, 'projects' => []];

    if (!is_file($path)) {
        return $defaults;
    }

    $raw = file_get_contents($path);
    if ($raw === false) {
        return $defaults;
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        return $defaults;
    }

    $folder = isset($data['inputFolder']) ? trim((string) $data['inputFolder']) : '';
    $folder = basename(str_replace('\\', '/', $folder));
    if ($folder === '.' || $folder === '..') {
        $folder = '';
    }
    $phase = isset($data['phase']) ? normalize_phase((int) $data['phase']) : 1;

    return [
        'inputFolder' => $folder,
        'phase' => $phase,
        'projects' => normalize_project_registry($data['projects'] ?? null),
    ];
}

/**
 * Phase shown for a project. The live folder uses the top-level phase.
 * A remembered phase wins over inference. Otherwise infer from artifacts.
 *
 * @param array{inputFolder: string, phase: int, projects: array<string, array{phase: int}>} $config
 */
function project_phase_for(array $config, string $folder): int
{
    if ($folder !== '' && $folder === ($config['inputFolder'] ?? '')) {
        return normalize_phase((int) ($config['phase'] ?? 1));
    }
    if (isset($config['projects'][$folder]['phase'])) {
        return normalize_phase((int) $config['projects'][$folder]['phase']);
    }

    return infer_project_phase($folder);
}

/**
 * @param array<string, array{phase: int}> $projects
 */
function save_app_config(string $folder, int $phase, array $projects): bool
{
    $folder = basename(str_replace('\\', '/', trim($folder)));
    if ($folder === '.' || $folder === '..') {
        $folder = '';
    }
    $phase = normalize_phase($phase);
    $projects = normalize_project_registry($projects);
    if ($folder !== '') {
        $projects[$folder] = ['phase' => $phase];
        ksort($projects, SORT_NATURAL | SORT_FLAG_CASE);
    }

    $json = json_encode(
        [
            'inputFolder' => $folder,
            'phase' => $phase,
            'projects' => $projects === [] ? new stdClass() : $projects,
        ],
        JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
    );
    if ($json === false) {
        return false;
    }

    return file_put_contents(app_config_path(), $json . "\n") !== false;
}

/**
 * Remember the live phase and fill in projects that have never been opened.
 * Returns the config after the registry is current.
 *
 * @return array{inputFolder: string, phase: int, projects: array<string, array{phase: int}>}
 */
function ensure_project_registry(): array
{
    $config = load_config();
    $projects = $config['projects'];
    $known = list_input_projects();
    $knownSet = array_fill_keys($known, true);
    foreach (array_keys($projects) as $name) {
        if (!isset($knownSet[$name])) {
            unset($projects[$name]);
        }
    }
    foreach ($known as $name) {
        if (!isset($projects[$name])) {
            $projects[$name] = ['phase' => infer_project_phase($name)];
        }
    }
    $folder = $config['inputFolder'];
    $phase = $config['phase'];
    if ($folder !== '' && isset($knownSet[$folder])) {
        $projects[$folder] = ['phase' => $phase];
    }

    $before = json_encode($config['projects']);
    $after = json_encode(normalize_project_registry($projects));
    if ($before !== $after) {
        save_app_config($folder, $phase, $projects);
        $config = load_config();
    }

    return $config;
}

function input_dir(string $folder): string
{
    return app_root() . '/inputs/' . $folder;
}

/**
 * Phase files live here so a note can use the same filename.
 */
function artifacts_dir(string $dir): string
{
    return $dir . '/artifacts';
}

function ensure_artifacts_dir(string $dir): bool
{
    $path = artifacts_dir($dir);
    if (is_dir($path)) {
        return true;
    }

    return mkdir($path, 0775, true) || is_dir($path);
}

function artifact_path(string $dir, string $name): string
{
    return artifacts_dir($dir) . '/' . $name;
}

/**
 * @param array<string, mixed> $data
 */
function save_artifact_json(string $dir, string $name, array $data): bool
{
    if (!ensure_artifacts_dir($dir)) {
        return false;
    }

    return save_json_file(artifact_path($dir, $name), $data);
}

/**
 * @return list<string>
 */
function list_note_files(string $dir): array
{
    if (!is_dir($dir)) {
        return [];
    }

    $skip = [
        'shorthands.md' => true,
    ];
    $files = [];

    foreach (scandir($dir) ?: [] as $name) {
        if ($name === '.' || $name === '..') {
            continue;
        }
        if ($name === 'attachments' || $name === 'artifacts') {
            continue;
        }
        if (isset($skip[$name])) {
            continue;
        }
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        if ($ext !== 'md' && $ext !== 'txt') {
            continue;
        }
        $path = $dir . '/' . $name;
        if (is_file($path)) {
            $files[] = $name;
        }
    }

    natcasesort($files);
    return array_values($files);
}

/**
 * @return array<string, mixed>|null
 */
function load_json_file(string $path): ?array
{
    if (!is_file($path)) {
        return null;
    }
    $raw = file_get_contents($path);
    if ($raw === false) {
        return null;
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : null;
}

/**
 * Build a fallback line list from the raw file when phase1.json is missing a file.
 *
 * @return list<array{n: int, text: string, marks: list<array<string, mixed>>}>
 */
function raw_file_lines(string $path): array
{
    if (!is_file($path)) {
        return [];
    }
    $content = file_get_contents($path);
    if ($content === false) {
        return [];
    }
    $content = str_replace(["\r\n", "\r"], "\n", $content);
    $parts = explode("\n", $content);
    // Drop trailing empty line from final newline
    if ($parts !== [] && end($parts) === '') {
        array_pop($parts);
    }

    $lines = [];
    $n = 1;
    foreach ($parts as $text) {
        $lines[] = [
            'n' => $n,
            'text' => $text,
            'marks' => [],
        ];
        $n++;
    }
    return $lines;
}

/**
 * @return list<string>
 */
function phase2_bucket_keys(): array
{
    return ['tasks', 'reference', 'articleCandidates'];
}

/**
 * @param mixed $tags
 * @return list<string>
 */
function normalize_tags($tags): array
{
    if (!is_array($tags)) {
        return [];
    }
    $out = [];
    $seen = [];
    foreach ($tags as $tag) {
        $name = trim((string) $tag);
        if ($name === '') {
            continue;
        }
        $key = strtolower($name);
        if (isset($seen[$key])) {
            continue;
        }
        $seen[$key] = true;
        $out[] = $name;
    }
    return $out;
}

/**
 * @param array<string, mixed> $organized
 * @return list<string>
 */
function collect_organized_tags(array $organized): array
{
    $out = [];
    $seen = [];
    foreach (phase2_bucket_keys() as $bucket) {
        $items = $organized[$bucket] ?? [];
        if (!is_array($items)) {
            continue;
        }
        foreach ($items as $item) {
            if (!is_array($item)) {
                continue;
            }
            foreach (normalize_tags($item['tags'] ?? []) as $tagName) {
                $key = strtolower($tagName);
                if (isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;
                $out[] = $tagName;
            }
        }
    }
    return $out;
}

/**
 * Merge two filter group headings when a divider between them is removed.
 */
function merge_filter_group_headings(string $left, string $right): string
{
    $left = trim($left);
    $right = trim($right);
    if ($left === '') {
        return $right;
    }
    if ($right === '') {
        return $left;
    }
    if (strcasecmp($left, $right) === 0) {
        return $left;
    }

    return $left . ' + ' . $right;
}

/**
 * @param mixed $layout
 * @param list<string> $availableTags
 * @return list<array{type: string, name?: string}>
 */
function normalize_filter_layout($layout, array $availableTags): array
{
    $available = [];
    foreach ($availableTags as $tagName) {
        $name = trim((string) $tagName);
        if ($name === '') {
            continue;
        }
        $available[strtolower($name)] = $name;
    }

    /** @var list<array{heading: string, tags: list<string>}> $groups */
    $groups = [];
    $heading = '';
    $tags = [];
    $used = [];

    $flushGroup = static function () use (&$groups, &$heading, &$tags): void {
        if ($tags === []) {
            $heading = '';

            return;
        }
        $groups[] = [
            'heading' => $heading,
            'tags' => $tags,
        ];
        $heading = '';
        $tags = [];
    };

    if (is_array($layout)) {
        foreach ($layout as $item) {
            if (!is_array($item)) {
                continue;
            }
            $type = (string) ($item['type'] ?? '');
            if ($type === 'heading') {
                $name = trim((string) ($item['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                if ($tags === []) {
                    $heading = $name;
                } elseif ($heading === '') {
                    $heading = $name;
                }
                continue;
            }
            if ($type === 'divider') {
                if ($tags !== []) {
                    $flushGroup();
                }
                // Optional heading on divider names the following group (compat).
                $after = trim((string) ($item['heading'] ?? ''));
                if ($after !== '') {
                    $heading = $after;
                }
                continue;
            }
            if ($type !== 'tag') {
                continue;
            }
            $name = trim((string) ($item['name'] ?? ''));
            if ($name === '') {
                continue;
            }
            $key = strtolower($name);
            if (!isset($available[$key]) || isset($used[$key])) {
                continue;
            }
            $used[$key] = true;
            $tags[] = $available[$key];
        }
    }
    $flushGroup();

    $missing = [];
    foreach ($available as $key => $name) {
        if (!isset($used[$key])) {
            $missing[] = $name;
        }
    }
    natcasesort($missing);
    $missing = array_values($missing);
    if ($missing !== []) {
        if ($groups === []) {
            $groups[] = ['heading' => '', 'tags' => $missing];
        } else {
            $last = count($groups) - 1;
            foreach ($missing as $name) {
                $groups[$last]['tags'][] = $name;
            }
        }
    }

    $out = [];
    foreach ($groups as $index => $group) {
        if ($group['tags'] === []) {
            continue;
        }
        if ($out !== []) {
            $out[] = ['type' => 'divider'];
        }
        if ($group['heading'] !== '') {
            $out[] = ['type' => 'heading', 'name' => $group['heading']];
        }
        foreach ($group['tags'] as $tagName) {
            $out[] = ['type' => 'tag', 'name' => $tagName];
        }
    }

    return $out;
}

/**
 * Per-notebook (tag) note id order for Notebook mode.
 *
 * @param mixed $order
 * @param array{tasks: list<array<string, mixed>>, reference: list<array<string, mixed>>, articleCandidates: list<array<string, mixed>>} $organized
 * @return array<string, list<string>>
 */
function normalize_notebook_order($order, array $organized): array
{
    $validIds = [];
    foreach (['tasks', 'reference', 'articleCandidates'] as $bucket) {
        $items = $organized[$bucket] ?? [];
        if (!is_array($items)) {
            continue;
        }
        foreach ($items as $item) {
            if (!is_array($item)) {
                continue;
            }
            $id = trim((string) ($item['id'] ?? ''));
            if ($id !== '') {
                $validIds[$id] = true;
            }
        }
    }

    $out = [];
    if (!is_array($order)) {
        return $out;
    }

    foreach ($order as $tagKey => $ids) {
        if (!is_string($tagKey) && !is_int($tagKey)) {
            continue;
        }
        $tag = trim((string) $tagKey);
        if ($tag === '' || !is_array($ids)) {
            continue;
        }
        $clean = [];
        $seen = [];
        foreach ($ids as $idRaw) {
            $id = trim((string) $idRaw);
            if ($id === '' || !isset($validIds[$id]) || isset($seen[$id])) {
                continue;
            }
            $seen[$id] = true;
            $clean[] = $id;
        }
        if ($clean !== []) {
            $out[$tag] = $clean;
        }
    }

    return $out;
}

/**
 * @param array<string, mixed> $item
 * @return array<string, mixed>
 */
function normalize_organized_item(array $item, string $bucket): array
{
    $id = trim((string) ($item['id'] ?? ''));
    $title = (string) ($item['title'] ?? ($id !== '' ? $id : 'Untitled'));
    $sources = $item['sources'] ?? [];
    if (!is_array($sources)) {
        $sources = [];
    }
    $sourcesOut = [];
    foreach ($sources as $src) {
        $sourcesOut[] = (string) $src;
    }

    $body = (string) ($item['body'] ?? '');
    $why = (string) ($item['why'] ?? '');
    $checked = !empty($item['checked']);

    if ($bucket === 'articleCandidates') {
        if ($why === '' && $body !== '') {
            $why = $body;
        }
        $normalized = [
            'id' => $id,
            'title' => $title,
            'why' => $why,
            'sources' => $sourcesOut,
            'tags' => normalize_tags($item['tags'] ?? []),
            'checked' => $checked,
        ];
    } else {
        if ($body === '' && $why !== '') {
            $body = $why;
        }
        $normalized = [
            'id' => $id,
            'title' => $title,
            'body' => $body,
            'sources' => $sourcesOut,
            'tags' => normalize_tags($item['tags'] ?? []),
            'checked' => $checked,
        ];
    }

    $isTask = organized_item_is_task($bucket, $title);
    $when = normalize_task_when($item['when'] ?? '');
    $hadStatus = array_key_exists('status', $item) && trim((string) $item['status']) !== '';
    if ($isTask || $when !== '' || $hadStatus) {
        $normalized['when'] = $when;
        $normalized['status'] = normalize_task_status($item['status'] ?? 'todo');
    }

    return $normalized;
}

/**
 * Scattered items are tasks. A card titled "Task: …" stays a task after a move.
 */
function organized_item_is_task(string $bucket, string $title): bool
{
    if ($bucket === 'tasks') {
        return true;
    }

    return str_starts_with(ltrim($title), 'Task: ');
}

/**
 * Do now / Do later / Revisit. Empty when the task has no timing yet.
 */
function normalize_task_when($value): string
{
    $when = strtolower(trim((string) $value));
    if ($when === 'now' || $when === 'do now') {
        return 'now';
    }
    if ($when === 'later' || $when === 'do later') {
        return 'later';
    }
    if ($when === 'revisit' || $when === 'revisit task') {
        return 'revisit';
    }

    return '';
}

/**
 * Kanban column. Missing or unknown values are Todo.
 */
function normalize_task_status($value): string
{
    $status = strtolower(trim((string) $value));
    if ($status === 'wip' || $status === 'in progress' || $status === 'doing') {
        return 'wip';
    }
    if ($status === 'done') {
        return 'done';
    }
    if ($status === 'archived' || $status === 'done archived' || $status === 'done-archived') {
        return 'archived';
    }

    return 'todo';
}

/**
 * True when the trimmed line is only a divider candidate: short or long
 * dashes (`--`, `---`, `------`), an HTML rule (`<hr>`), or multiple asterisks.
 */
function phase1_is_separator(string $text): bool
{
    $trim = trim($text);
    if ($trim === '') {
        return false;
    }
    if (preg_match('/^-{2,}$/', $trim) === 1) {
        return true;
    }
    if (preg_match('/^\*{2,}$/', $trim) === 1) {
        return true;
    }

    return preg_match('/^<hr\b[^>]*>$/i', $trim) === 1;
}

/**
 * Indexes of blank lines that sit in a run of two or more.
 * One blank line is paragraph space. Two or more are a divider candidate.
 *
 * @param list<array<string, mixed>> $lines
 * @return array<int, true>
 */
function phase1_blank_run_indexes(array $lines): array
{
    $indexes = [];
    $run = [];
    $flush = function () use (&$run, &$indexes): void {
        if (count($run) >= 2) {
            foreach ($run as $i) {
                $indexes[$i] = true;
            }
        }
        $run = [];
    };
    foreach ($lines as $i => $line) {
        $blank = is_array($line) && trim((string) ($line['text'] ?? '')) === '';
        if ($blank) {
            $run[] = $i;
            continue;
        }
        $flush();
    }
    $flush();

    return $indexes;
}

function phase1_dash_length(string $text): int
{
    $trim = trim($text);
    if ($trim === '' || preg_match('/^-{2,}$/', $trim) !== 1) {
        return 0;
    }

    return strlen($trim);
}

/**
 * @return list<int>
 */
function phase1_thought_palette(): array
{
    return [199, 152, 42, 270, 330, 12, 88, 230];
}

/**
 * Hue for note $id (1-based). Skips the previous note's hue so neighbors differ.
 */
function phase1_thought_hue(int $id, ?int $previous = null): int
{
    $hues = phase1_thought_palette();
    $count = count($hues);
    $hue = $hues[($id - 1) % $count];
    if ($previous !== null && $hue === $previous) {
        $hue = $hues[$id % $count];
    }

    return $hue;
}

function phase1_thought_preview(string $text, int $max = 84): string
{
    $text = trim((string) (preg_replace('/\s+/u', ' ', $text) ?? ''));
    if ($text === '') {
        return '';
    }
    if (function_exists('mb_strlen') && mb_strlen($text) > $max) {
        return rtrim(mb_substr($text, 0, $max - 1)) . '…';
    }
    if (strlen($text) > $max) {
        return rtrim(substr($text, 0, $max - 1)) . '…';
    }

    return $text;
}

/**
 * Group source lines into distinct notes.
 * A divider line (`--`, `---`, `------`, `<hr>`, or a line of asterisks) is a
 * candidate break, and so is a run of two or more blank lines. One blank line
 * is paragraph space. Dash length does not decide; the skill joins a divider
 * that is only a section of the same idea or article. Files with no divider
 * split on every blank line instead.
 *
 * User overrides: `splits` are source line numbers that start a new note even
 * when the file has no break there. `joins` are source line numbers that stay
 * with the previous note even when a divider or blank line would split them.
 * `deletes` are source line numbers left out of every phase. The note file
 * itself is unchanged.
 *
 * @param list<array<string, mixed>> $lines
 * @param array{splits?: list<int>, joins?: list<int>, deletes?: list<int>} $overrides
 * @return array{mode: string, thoughts: list<array{id: int, start: int, end: int, preview: string, lines: int, hue: int, uncertain: bool, added: bool, blocked: bool, indexes: list<int>}>}
 */
function phase1_thoughts(array $lines, array $overrides = []): array
{
    $lines = array_values($lines);
    $blankRuns = phase1_blank_run_indexes($lines);
    $hasHardBreak = $blankRuns !== [];
    if (!$hasHardBreak) {
        foreach ($lines as $line) {
            if (!is_array($line)) {
                continue;
            }
            if (phase1_is_separator((string) ($line['text'] ?? ''))) {
                $hasHardBreak = true;
                break;
            }
        }
    }

    $splits = [];
    foreach ($overrides['splits'] ?? [] as $n) {
        $n = (int) $n;
        if ($n > 0) {
            $splits[$n] = true;
        }
    }
    $joins = [];
    foreach ($overrides['joins'] ?? [] as $n) {
        $n = (int) $n;
        if ($n > 0) {
            $joins[$n] = true;
        }
    }
    $deletes = [];
    foreach ($overrides['deletes'] ?? [] as $n) {
        $n = (int) $n;
        if ($n > 0) {
            $deletes[$n] = true;
        }
    }

    $thoughts = [];
    $current = [];
    $flush = function () use (&$thoughts, &$current, $lines): void {
        $content = [];
        foreach ($current as $i) {
            $text = trim((string) ($lines[$i]['text'] ?? ''));
            if ($text !== '') {
                $content[] = $i;
            }
        }
        if ($content === []) {
            $current = [];
            return;
        }
        while ($current !== [] && trim((string) ($lines[$current[0]]['text'] ?? '')) === '') {
            array_shift($current);
        }
        while ($current !== [] && trim((string) ($lines[$current[count($current) - 1]]['text'] ?? '')) === '') {
            array_pop($current);
        }
        $firstRow = $lines[$content[0]];
        $firstText = (string) (is_array($firstRow) ? ($firstRow['text'] ?? '') : '');
        if (is_array($firstRow) && phase1_line_is_image_only($firstText)) {
            $imageLabel = phase1_image_summary_label($firstRow);
            if ($imageLabel !== '') {
                $firstText = $imageLabel;
            }
        }
        $startN = (int) ($lines[$content[0]]['n'] ?? ($content[0] + 1));
        $last = $content[count($content) - 1];
        $endN = (int) ($lines[$last]['n'] ?? ($last + 1));
        $uncertain = false;
        $added = false;
        $blocked = false;
        foreach ($content as $i) {
            $row = $lines[$i];
            $marks = $row['marks'] ?? [];
            if (is_array($marks)) {
                foreach ($marks as $mark) {
                    if (is_array($mark) && ($mark['type'] ?? '') === 'uncertain') {
                        $uncertain = true;
                        break;
                    }
                }
            }
            $yt = $row['youtube'] ?? null;
            if (is_array($yt) && !empty($yt['added'])) {
                $added = true;
            }
            $link = $row['link'] ?? null;
            if (is_array($link)) {
                if (!empty($link['added'])) {
                    $added = true;
                }
                if (!empty($link['blocked'])) {
                    $blocked = true;
                }
            }
            if (is_array($row) && phase1_line_has_image_reading($row)) {
                $added = true;
            }
        }
        $id = count($thoughts) + 1;
        $thoughts[] = [
            'id' => $id,
            'start' => $startN,
            'end' => $endN,
            'preview' => phase1_thought_preview($firstText),
            'lines' => count($current),
            'hue' => 0,
            'uncertain' => $uncertain,
            'added' => $added,
            'blocked' => $blocked,
            'indexes' => $current,
        ];
        $current = [];
    };

    $pendingBoundary = false;
    foreach ($lines as $i => $line) {
        if (!is_array($line)) {
            continue;
        }
        $text = (string) ($line['text'] ?? '');
        $n = (int) ($line['n'] ?? ($i + 1));
        if (isset($deletes[$n])) {
            continue;
        }
        $isSeparator = $hasHardBreak
            ? (phase1_is_separator($text) || isset($blankRuns[$i]))
            : (trim($text) === '');
        if ($isSeparator) {
            if ($current !== []) {
                $pendingBoundary = true;
            }
            continue;
        }
        if ($pendingBoundary && trim($text) === '') {
            continue;
        }
        $forceSplit = isset($splits[$n]);
        $forceJoin = isset($joins[$n]);
        $break = false;
        if ($current !== []) {
            if ($forceSplit) {
                $break = true;
            } elseif ($pendingBoundary && !$forceJoin) {
                $break = true;
            }
        }
        if ($break) {
            $flush();
        }
        $pendingBoundary = false;
        $current[] = $i;
    }
    $flush();

    $previousHue = null;
    foreach ($thoughts as $i => $thought) {
        $hue = phase1_thought_hue($i + 1, $previousHue);
        $thoughts[$i]['hue'] = $hue;
        $previousHue = $hue;
    }

    $mode = $hasHardBreak ? 'dividers' : 'blanks';

    return ['mode' => $mode, 'thoughts' => $thoughts];
}

/**
 * Deleted source lines grouped back into ideas, so Phase 1 can offer Restore.
 * A divider starts a new deleted idea. Blank lines inside a run stay with it.
 *
 * @param list<array<string, mixed>> $lines
 * @param list<int> $deletes
 * @return list<array{lines: list<int>, start: int, end: int, preview: string}>
 */
function phase1_deleted_ideas(array $lines, array $deletes): array
{
    $set = [];
    foreach ($deletes as $n) {
        $n = (int) $n;
        if ($n > 0) {
            $set[$n] = true;
        }
    }
    if ($set === []) {
        return [];
    }

    $ideas = [];
    $buf = [];
    $flush = static function () use (&$ideas, &$buf): void {
        $content = [];
        $preview = '';
        foreach ($buf as $row) {
            $content[] = (int) $row['n'];
            if ($preview === '') {
                $preview = phase1_thought_preview((string) $row['text']);
            }
        }
        if ($content !== []) {
            $ideas[] = [
                'lines' => $content,
                'start' => $content[0],
                'end' => $content[count($content) - 1],
                'preview' => $preview,
            ];
        }
        $buf = [];
    };

    foreach ($lines as $i => $line) {
        if (!is_array($line)) {
            continue;
        }
        $text = (string) ($line['text'] ?? '');
        $n = (int) ($line['n'] ?? ($i + 1));
        $blank = trim($text) === '';
        $sep = phase1_is_separator($text);
        $deletedContent = isset($set[$n]) && !$blank && !$sep;
        if ($deletedContent) {
            $buf[] = ['n' => $n, 'text' => $text];
            continue;
        }
        if ($sep) {
            if ($buf !== []) {
                $flush();
            }
            continue;
        }
        if ($blank) {
            continue;
        }
        if ($buf !== []) {
            $flush();
        }
    }
    if ($buf !== []) {
        $flush();
    }

    return $ideas;
}

/**
 * Uncertain tokens on one source line.
 *
 * @param array<string, mixed> $line
 * @return array{has: bool, tokens: list<string>, tokenless: bool}
 */
function phase1_uncertain_parts(array $line): array
{
    $tokens = [];
    $tokenless = false;
    $has = false;
    $marks = $line['marks'] ?? [];
    if (!is_array($marks)) {
        return ['has' => false, 'tokens' => [], 'tokenless' => false];
    }
    foreach ($marks as $mark) {
        if (!is_array($mark) || ($mark['type'] ?? '') !== 'uncertain') {
            continue;
        }
        $has = true;
        $token = phase1_shorthand_key((string) ($mark['token'] ?? ''));
        if ($token === '') {
            $tokenless = true;
            continue;
        }
        if (!in_array($token, $tokens, true)) {
            $tokens[] = $token;
        }
    }

    return ['has' => $has, 'tokens' => $tokens, 'tokenless' => $tokenless];
}

function phase1_line_suggestion_text(array $suggestions, string $file, int $line): string
{
    $suggestions = normalize_phase1_suggestions($suggestions);

    return trim((string) ($suggestions['lines'][$file . ':' . $line] ?? ''));
}

/**
 * A shorthand line leaves Needs attention once every flagged token has a Suggest
 * note, or the line itself has a comment.
 *
 * @param list<string> $tokens
 * @param array<string, mixed> $suggestions
 */
function phase1_uncertain_handled(string $file, int $line, array $tokens, bool $tokenless, array $suggestions): bool
{
    if (phase1_line_suggestion_text($suggestions, $file, $line) !== '') {
        return true;
    }
    if ($tokenless || $tokens === []) {
        return false;
    }
    foreach ($tokens as $token) {
        if (trim(phase1_shorthand_suggestion($suggestions, (string) $token)) === '') {
            return false;
        }
    }

    return true;
}

/**
 * A blocked URL leaves Needs attention once that line has a comment or a saved paste.
 *
 * @param array<string, mixed> $suggestions
 */
function phase1_blocked_handled(string $file, int $line, bool $pasted, array $suggestions): bool
{
    if (phase1_line_suggestion_text($suggestions, $file, $line) !== '') {
        return true;
    }

    return $pasted;
}

/**
 * Every Needs-attention item, so the page can drop one as soon as it is handled.
 *
 * @param array<string, mixed>|null $phase1
 * @param list<string> $noteFiles
 * @return list<array<string, mixed>>
 */
function phase1_attention_catalog(?array $phase1, array $noteFiles): array
{
    $items = [];
    if (!is_array($phase1) || !isset($phase1['files']) || !is_array($phase1['files'])) {
        return $items;
    }
    $files = $phase1['files'];
    foreach ($noteFiles as $file) {
        $fileData = $files[$file] ?? null;
        if (!is_array($fileData) || !is_array($fileData['lines'] ?? null)) {
            continue;
        }
        foreach ($fileData['lines'] as $line) {
            if (!is_array($line)) {
                continue;
            }
            $n = (int) ($line['n'] ?? 0);
            if ($n < 1) {
                continue;
            }
            $parts = phase1_uncertain_parts($line);
            if ($parts['has']) {
                $items[] = [
                    'file' => $file,
                    'line' => $n,
                    'kind' => 'uncertain',
                    'tokens' => $parts['tokens'],
                    'tokenless' => $parts['tokenless'],
                ];
            }
            $link = $line['link'] ?? null;
            if (is_array($link) && !empty($link['blocked'])) {
                $pasted = trim((string) ($link['userPaste'] ?? '')) !== ''
                    || trim((string) ($link['userNote'] ?? '')) !== '';
                $items[] = [
                    'file' => $file,
                    'line' => $n,
                    'kind' => 'blocked',
                    'pasted' => $pasted,
                ];
            }
        }
    }

    return $items;
}

/**
 * Embedded-image readings on a Phase 1 line.
 * One embed uses `image`. Several embeds on the same line use `images`.
 *
 * @param array<string, mixed> $line
 * @return list<array{src: string, read: bool, about: string, details: list<string>, reason: string}>
 */
function phase1_image_entries(array $line): array
{
    $raw = [];
    if (isset($line['images']) && is_array($line['images'])) {
        $raw = $line['images'];
    } elseif (isset($line['image']) && is_array($line['image'])) {
        $raw = [$line['image']];
    }

    $out = [];
    foreach ($raw as $entry) {
        if (!is_array($entry)) {
            continue;
        }
        $details = [];
        if (isset($entry['details']) && is_array($entry['details'])) {
            foreach ($entry['details'] as $detail) {
                $detail = trim((string) $detail);
                if ($detail !== '') {
                    $details[] = $detail;
                }
            }
        }
        $out[] = [
            'src' => trim((string) ($entry['src'] ?? '')),
            'read' => !empty($entry['read']),
            'about' => trim((string) ($entry['about'] ?? '')),
            'details' => $details,
            'reason' => trim((string) ($entry['reason'] ?? '')),
        ];
    }

    return $out;
}

function phase1_line_is_image_only(string $text): bool
{
    $text = trim($text);
    if ($text === '') {
        return false;
    }

    return preg_match(
        '/^(?:!\[\[[^\]\n]+\]\]|!\[[^\]\n]*\]\([^)\n]+\)|<img\b[^>]*>)$/iu',
        $text
    ) === 1;
}

/**
 * Green added text for pictures that were read. Empty when there is nothing to show.
 *
 * @param array<string, mixed> $line
 */
function phase1_image_added_text(array $line): string
{
    $entries = phase1_image_entries($line);
    $many = count($entries) > 1;
    $blocks = [];
    foreach ($entries as $entry) {
        if (!$entry['read'] || ($entry['about'] === '' && $entry['details'] === [])) {
            continue;
        }
        $head = $entry['about'];
        if ($many && $entry['src'] !== '') {
            $head = $entry['src'] . ($head !== '' ? ' — ' . $head : '');
        }
        if ($head === '' && $entry['src'] !== '') {
            $head = $entry['src'];
        }
        $rows = [];
        if ($head !== '') {
            $rows[] = '+ ' . $head;
        }
        foreach ($entry['details'] as $detail) {
            $rows[] = '- ' . $detail;
        }
        if ($rows !== []) {
            $blocks[] = implode("\n", $rows);
        }
    }

    return implode("\n\n", $blocks);
}

/**
 * @param array<string, mixed> $line
 * @return list<string>
 */
function phase1_image_unread_lines(array $line): array
{
    $out = [];
    foreach (phase1_image_entries($line) as $entry) {
        if ($entry['read']) {
            continue;
        }
        $src = $entry['src'] !== '' ? $entry['src'] : 'photo';
        $reason = $entry['reason'] !== '' ? $entry['reason'] : 'could not be read';
        $out[] = 'Could not read ' . $src . ' — ' . $reason;
    }

    return $out;
}

/**
 * Short label when a note opens on a picture.
 *
 * @param array<string, mixed> $line
 */
function phase1_image_summary_label(array $line): string
{
    foreach (phase1_image_entries($line) as $entry) {
        if (!$entry['read']) {
            continue;
        }
        if ($entry['about'] !== '') {
            return $entry['about'];
        }
        if ($entry['details'] !== []) {
            return $entry['details'][0];
        }
    }
    if (phase1_image_unread_lines($line) !== []) {
        return 'Could not read photo';
    }

    return '';
}

/**
 * @param array<string, mixed> $line
 */
function phase1_line_has_image_reading(array $line): bool
{
    return phase1_image_added_text($line) !== '';
}

/**
 * @param array<string, mixed>|null $phase1
 * @param list<string> $noteFiles
 * @param array<string, mixed> $suggestions
 * @return array{files: int, uncertain: int, youtube: int, links: int, images: int, blocked: int}
 */
function phase1_review_counts(?array $phase1, array $noteFiles, array $suggestions = []): array
{
    $suggestions = normalize_phase1_suggestions($suggestions);
    $uncertain = 0;
    $youtube = 0;
    $links = 0;
    $images = 0;
    $blocked = 0;
    if (is_array($phase1) && isset($phase1['files']) && is_array($phase1['files'])) {
        foreach ($phase1['files'] as $fileName => $fileData) {
            $fileName = (string) $fileName;
            if (!is_array($fileData)) {
                continue;
            }
            $lines = $fileData['lines'] ?? [];
            if (!is_array($lines)) {
                continue;
            }
            foreach ($lines as $line) {
                if (!is_array($line)) {
                    continue;
                }
                $n = (int) ($line['n'] ?? 0);
                $parts = phase1_uncertain_parts($line);
                if ($parts['has'] && !phase1_uncertain_handled($fileName, $n, $parts['tokens'], $parts['tokenless'], $suggestions)) {
                    $uncertain++;
                }
                $yt = $line['youtube'] ?? null;
                if (is_array($yt) && !empty($yt['added'])) {
                    $youtube++;
                }
                if (phase1_line_has_image_reading($line)) {
                    $images++;
                }
                $link = $line['link'] ?? null;
                if (is_array($link)) {
                    if (!empty($link['blocked'])) {
                        $pasted = trim((string) ($link['userPaste'] ?? '')) !== ''
                            || trim((string) ($link['userNote'] ?? '')) !== '';
                        if (!phase1_blocked_handled($fileName, $n, $pasted, $suggestions)) {
                            $blocked++;
                        }
                    }
                    if (!empty($link['added'])) {
                        $links++;
                    }
                }
            }
        }
    }

    return [
        'files' => count($noteFiles),
        'uncertain' => $uncertain,
        'youtube' => $youtube,
        'links' => $links,
        'images' => $images,
        'blocked' => $blocked,
    ];
}

function phase1_anchor(string $kind, string $file, int $line): string
{
    $slug = strtolower((string) preg_replace('/[^a-zA-Z0-9]+/', '-', $file));
    $slug = trim($slug, '-');
    if ($slug === '') {
        $slug = 'file';
    }

    return 'p1-' . $kind . '-' . $slug . '-' . $line;
}

function phase1_jump_href(string $file, string $activeFile, string $anchor, int $previewPhase = 0): string
{
    $preview = ($previewPhase >= 1 && $previewPhase <= 3) ? 'preview=' . $previewPhase : '';
    if ($file === $activeFile) {
        return ($preview !== '' ? '?' . $preview : '') . '#' . $anchor;
    }

    return '?file=' . rawurlencode($file) . ($preview !== '' ? '&' . $preview : '') . '#' . $anchor;
}

/**
 * One row per counted Phase 1 item, so the sticky totals can jump to each one.
 *
 * @param array<string, mixed>|null $phase1
 * @param list<string> $noteFiles
 * @param array<string, mixed> $suggestions
 * @return array<string, list<array<string, mixed>>>
 */
function phase1_review_jumps(?array $phase1, array $noteFiles, string $activeFile, int $previewPhase = 0, array $suggestions = []): array
{
    $suggestions = normalize_phase1_suggestions($suggestions);
    $many = count($noteFiles) > 1;
    $jumps = [
        'files' => [],
        'uncertain' => [],
        'youtube' => [],
        'links' => [],
        'images' => [],
        'blocked' => [],
    ];

    foreach ($noteFiles as $file) {
        $jumps['files'][] = [
            'text' => $file,
            'title' => $file,
            'href' => phase1_jump_href($file, $activeFile, 'p1-file', $previewPhase),
            'id' => $file === $activeFile ? 'p1-file' : '',
        ];

        $lines = [];
        if (is_array($phase1) && isset($phase1['files'][$file]['lines']) && is_array($phase1['files'][$file]['lines'])) {
            $lines = $phase1['files'][$file]['lines'];
        }
        foreach ($lines as $line) {
            if (!is_array($line)) {
                continue;
            }
            $n = (int) ($line['n'] ?? 0);
            $text = (string) ($line['text'] ?? '');
            $where = ($many ? $file . ' · ' : '') . 'line ' . $n;

            $parts = phase1_uncertain_parts($line);
            if ($parts['has']) {
                $shownTokens = $parts['tokens'];
                if ($parts['tokenless']) {
                    $shownTokens[] = 'uncertain';
                }
                $snippet = phase1_thought_preview($text, 120);
                $label = $where . ' · ' . implode(', ', $shownTokens);
                if ($snippet !== '') {
                    $label .= ' — ' . $snippet;
                }
                $anchor = phase1_anchor('line', $file, $n);
                $jumps['uncertain'][] = [
                    'text' => $label,
                    'title' => $label,
                    'href' => phase1_jump_href($file, $activeFile, $anchor, $previewPhase),
                    'id' => $file === $activeFile ? $anchor : '',
                    'file' => $file,
                    'line' => $n,
                    'handled' => phase1_uncertain_handled($file, $n, $parts['tokens'], $parts['tokenless'], $suggestions),
                ];
            }

            $yt = $line['youtube'] ?? null;
            if (is_array($yt) && !empty($yt['added'])) {
                $title = trim((string) ($yt['title'] ?? ''));
                if ($title === '') {
                    $title = phase1_thought_preview($text, 120);
                }
                $label = $where . ' · ' . ($title !== '' ? $title : 'YouTube');
                $anchor = phase1_anchor('yt', $file, $n);
                $jumps['youtube'][] = [
                    'text' => $label,
                    'title' => $label,
                    'href' => phase1_jump_href($file, $activeFile, $anchor, $previewPhase),
                    'id' => $file === $activeFile ? $anchor : '',
                ];
            }

            if (phase1_line_has_image_reading($line)) {
                $title = phase1_image_summary_label($line);
                if ($title === '') {
                    $title = phase1_thought_preview($text, 120);
                }
                $label = $where . ' · ' . ($title !== '' ? phase1_thought_preview($title, 120) : 'Image');
                $anchor = phase1_anchor('img', $file, $n);
                $jumps['images'][] = [
                    'text' => $label,
                    'title' => $label,
                    'href' => phase1_jump_href($file, $activeFile, $anchor, $previewPhase),
                    'id' => $file === $activeFile ? $anchor : '',
                ];
            }

            $link = $line['link'] ?? null;
            if (!is_array($link)) {
                continue;
            }
            $url = trim((string) ($link['url'] ?? $text));
            $title = trim((string) ($link['title'] ?? ''));
            $shown = $title !== '' ? $title : $url;
            if (!empty($link['added'])) {
                $anchor = phase1_anchor('link', $file, $n);
                $label = $where . ' · ' . ($shown !== '' ? $shown : 'Link');
                $jumps['links'][] = [
                    'text' => $label,
                    'title' => $label . ($url !== '' && $url !== $shown ? ' — ' . $url : ''),
                    'href' => phase1_jump_href($file, $activeFile, $anchor, $previewPhase),
                    'id' => $file === $activeFile ? $anchor : '',
                ];
            }
            if (!empty($link['blocked'])) {
                $intent = trim((string) ($link['intent'] ?? ''));
                $label = $where . ' · ' . ($url !== '' ? $url : 'Blocked URL');
                if ($intent !== '') {
                    $label .= ' — ' . phase1_thought_preview($intent, 80);
                }
                $anchor = phase1_anchor('blocked', $file, $n);
                $pasted = trim((string) ($link['userPaste'] ?? '')) !== ''
                    || trim((string) ($link['userNote'] ?? '')) !== '';
                $jumps['blocked'][] = [
                    'text' => $label,
                    'title' => $label,
                    'href' => phase1_jump_href($file, $activeFile, $anchor, $previewPhase),
                    'id' => $file === $activeFile ? $anchor : '',
                    'file' => $file,
                    'line' => $n,
                    'handled' => phase1_blocked_handled($file, $n, $pasted, $suggestions),
                ];
            }
        }
    }

    return $jumps;
}

/**
 * Per-file Phase 1 nav badges: attention (shorthands + blocked) vs quiet added enrichments.
 *
 * @param array<string, mixed>|null $phase1
 * @param list<string> $noteFiles
 * @param array<string, mixed> $suggestions
 * @return array<string, array{uncertain: int, blocked: int, attention: int, added: int}>
 */
function phase1_file_nav_stats(?array $phase1, array $noteFiles, array $suggestions = []): array
{
    $suggestions = normalize_phase1_suggestions($suggestions);
    $out = [];
    foreach ($noteFiles as $name) {
        $out[$name] = [
            'uncertain' => 0,
            'blocked' => 0,
            'attention' => 0,
            'added' => 0,
        ];
    }

    if (!is_array($phase1) || !isset($phase1['files']) || !is_array($phase1['files'])) {
        return $out;
    }

    foreach ($phase1['files'] as $fileName => $fileData) {
        $fileName = (string) $fileName;
        if (!isset($out[$fileName]) || !is_array($fileData)) {
            continue;
        }
        $lines = $fileData['lines'] ?? [];
        if (!is_array($lines)) {
            continue;
        }
        $uncertain = 0;
        $blocked = 0;
        $added = 0;
        foreach ($lines as $line) {
            if (!is_array($line)) {
                continue;
            }
            $n = (int) ($line['n'] ?? 0);
            $parts = phase1_uncertain_parts($line);
            if ($parts['has'] && !phase1_uncertain_handled($fileName, $n, $parts['tokens'], $parts['tokenless'], $suggestions)) {
                $uncertain++;
            }
            $yt = $line['youtube'] ?? null;
            if (is_array($yt) && !empty($yt['added'])) {
                $added++;
            }
            if (phase1_line_has_image_reading($line)) {
                $added++;
            }
            $link = $line['link'] ?? null;
            if (is_array($link)) {
                if (!empty($link['blocked'])) {
                    $pasted = trim((string) ($link['userPaste'] ?? '')) !== ''
                        || trim((string) ($link['userNote'] ?? '')) !== '';
                    if (!phase1_blocked_handled($fileName, $n, $pasted, $suggestions)) {
                        $blocked++;
                    }
                }
                if (!empty($link['added'])) {
                    $added++;
                }
            }
        }
        $out[$fileName] = [
            'uncertain' => $uncertain,
            'blocked' => $blocked,
            'attention' => $uncertain + $blocked,
            'added' => $added,
        ];
    }

    return $out;
}

/**
 * @param array<string, mixed>|null $organized
 * @return array{tasks: list<array<string, mixed>>, reference: list<array<string, mixed>>, articleCandidates: list<array<string, mixed>>}
 */
function normalize_organized(?array $organized): array
{
    $out = [
        'tasks' => [],
        'reference' => [],
        'articleCandidates' => [],
    ];
    if (!is_array($organized)) {
        return $out;
    }

    foreach (phase2_bucket_keys() as $bucket) {
        $items = $organized[$bucket] ?? [];
        if (!is_array($items)) {
            continue;
        }
        foreach ($items as $item) {
            if (!is_array($item)) {
                continue;
            }
            $normalized = normalize_organized_item($item, $bucket);
            if ($normalized['id'] === '') {
                continue;
            }
            $out[$bucket][] = $normalized;
        }
    }

    return $out;
}

/**
 * @param array<string, mixed> $data
 */
function save_json_file(string $path, array $data): bool
{
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return false;
    }
    return file_put_contents($path, $json . "\n") !== false;
}

/**
 * Write userPaste / userNote onto a blocked (or any) link line in phase1.json.
 *
 * @param array<string, mixed> $phase1
 * @return array{ok: bool, error?: string, phase1?: array<string, mixed>}
 */
function apply_phase1_url_paste(array $phase1, string $file, int $lineN, string $userPaste, string $userNote): array
{
    $file = trim($file);
    if ($file === '' || $lineN < 1) {
        return ['ok' => false, 'error' => 'Expected file and positive line number.'];
    }
    if (!isset($phase1['files']) || !is_array($phase1['files'])) {
        return ['ok' => false, 'error' => 'phase1.json has no files map.'];
    }
    if (!isset($phase1['files'][$file]) || !is_array($phase1['files'][$file])) {
        return ['ok' => false, 'error' => 'Unknown file in phase1.json.'];
    }
    $lines = $phase1['files'][$file]['lines'] ?? null;
    if (!is_array($lines)) {
        return ['ok' => false, 'error' => 'File has no lines in phase1.json.'];
    }

    $found = false;
    foreach ($lines as $idx => $line) {
        if (!is_array($line)) {
            continue;
        }
        if ((int) ($line['n'] ?? 0) !== $lineN) {
            continue;
        }
        $link = $line['link'] ?? null;
        if (!is_array($link)) {
            $link = [];
        }
        $link['userPaste'] = $userPaste;
        $link['userNote'] = $userNote;
        if (!isset($link['url']) || trim((string) $link['url']) === '') {
            $link['url'] = trim((string) ($line['text'] ?? ''));
        }
        if (!isset($link['intent'])) {
            $link['intent'] = '';
        }
        if (!isset($link['title'])) {
            $link['title'] = '';
        }
        if (!isset($link['about'])) {
            $link['about'] = '';
        }
        if (!array_key_exists('added', $link)) {
            $link['added'] = false;
        }
        if (!array_key_exists('blocked', $link)) {
            $link['blocked'] = true;
        }
        $line['link'] = $link;
        $lines[$idx] = $line;
        $found = true;
        break;
    }

    if (!$found) {
        return ['ok' => false, 'error' => 'Line not found in phase1.json.'];
    }

    $phase1['files'][$file]['lines'] = $lines;
    return ['ok' => true, 'phase1' => $phase1];
}

function phase2_suggestions_path(string $dir): string
{
    return artifact_path($dir, 'phase2-suggestions.md');
}

/**
 * Panel keys that accept whole-section Suggest notes (match phase2 buckets).
 *
 * @return list<string>
 */
function phase2_suggestion_panel_keys(): array
{
    return ['tasks', 'reference', 'articleCandidates'];
}

/**
 * @param mixed $data
 * @return array{panel: array{tasks: string, reference: string, articleCandidates: string}, items: array<string, string>}
 */
function normalize_phase2_suggestions($data): array
{
    $panelKeys = phase2_suggestion_panel_keys();
    $out = [
        'panel' => [
            'tasks' => '',
            'reference' => '',
            'articleCandidates' => '',
        ],
        'items' => [],
    ];
    if (!is_array($data)) {
        return $out;
    }

    $panel = $data['panel'] ?? null;
    if (is_array($panel)) {
        foreach ($panelKeys as $key) {
            $out['panel'][$key] = trim((string) ($panel[$key] ?? ''));
        }
    }

    $items = $data['items'] ?? null;
    if (is_array($items)) {
        foreach ($items as $id => $text) {
            $itemId = trim((string) $id);
            if ($itemId === '') {
                continue;
            }
            $body = trim((string) $text);
            if ($body === '') {
                continue;
            }
            $out['items'][$itemId] = $body;
        }
    }

    return $out;
}

/**
 * @return array{panel: array{tasks: string, reference: string, articleCandidates: string}, items: array<string, string>}
 */
function parse_phase2_suggestions_md(string $raw): array
{
    $panelKeys = phase2_suggestion_panel_keys();
    $out = [
        'panel' => [
            'tasks' => '',
            'reference' => '',
            'articleCandidates' => '',
        ],
        'items' => [],
    ];

    $raw = str_replace(["\r\n", "\r"], "\n", $raw);
    $lines = explode("\n", $raw);
    $section = null; // 'panel:{key}' | 'item:{id}'
    $buf = [];

    $flush = static function () use (&$section, &$buf, &$out, $panelKeys): void {
        if ($section === null) {
            $buf = [];
            return;
        }
        $text = trim(implode("\n", $buf));
        $buf = [];
        if ($text === '') {
            return;
        }
        if (strpos($section, 'panel:') === 0) {
            $key = substr($section, 6);
            if (in_array($key, $panelKeys, true)) {
                $out['panel'][$key] = $text;
            }
            return;
        }
        if (strpos($section, 'item:') === 0) {
            $id = substr($section, 5);
            if ($id !== '') {
                $out['items'][$id] = $text;
            }
        }
    };

    foreach ($lines as $line) {
        if (preg_match('/^##\s+Panel:\s*(tasks|reference|articleCandidates)\s*$/i', $line, $m)) {
            $flush();
            $keyMap = [
                'tasks' => 'tasks',
                'reference' => 'reference',
                'articlecandidates' => 'articleCandidates',
            ];
            $key = $keyMap[strtolower($m[1])] ?? null;
            if ($key !== null) {
                $section = 'panel:' . $key;
            }
            continue;
        }
        if (preg_match('/^##\s+Item:\s*(\S+)\s*$/i', $line, $m)) {
            $flush();
            $section = 'item:' . trim($m[1]);
            continue;
        }
        if (preg_match('/^#\s+/', $line) && $section === null) {
            continue;
        }
        if ($section !== null) {
            $buf[] = $line;
        }
    }
    $flush();

    return normalize_phase2_suggestions($out);
}

/**
 * @param array{panel: array{tasks: string, reference: string, articleCandidates: string}, items: array<string, string>} $data
 */
function format_phase2_suggestions_md(array $data): string
{
    $data = normalize_phase2_suggestions($data);
    $parts = ["# Phase 2 suggestions", ''];

    foreach (phase2_suggestion_panel_keys() as $key) {
        $panelText = $data['panel'][$key];
        if ($panelText === '') {
            continue;
        }
        $parts[] = '## Panel: ' . $key;
        $parts[] = '';
        $parts[] = $panelText;
        $parts[] = '';
    }

    foreach ($data['items'] as $id => $text) {
        $parts[] = '## Item: ' . $id;
        $parts[] = '';
        $parts[] = $text;
        $parts[] = '';
    }

    $md = rtrim(implode("\n", $parts));
    return $md === '# Phase 2 suggestions' ? "# Phase 2 suggestions\n" : $md . "\n";
}

/**
 * @return array{panel: array{tasks: string, reference: string, articleCandidates: string}, items: array<string, string>}
 */
function load_phase2_suggestions(string $dir): array
{
    $path = phase2_suggestions_path($dir);
    if (!is_file($path)) {
        return normalize_phase2_suggestions(null);
    }
    $raw = file_get_contents($path);
    if ($raw === false) {
        return normalize_phase2_suggestions(null);
    }
    return parse_phase2_suggestions_md($raw);
}

/**
 * @param array<string, mixed> $data
 */
function save_phase2_suggestions(string $dir, array $data): bool
{
    $normalized = normalize_phase2_suggestions($data);
    $md = format_phase2_suggestions_md($normalized);
    $path = phase2_suggestions_path($dir);

    $panelEmpty = true;
    foreach (phase2_suggestion_panel_keys() as $key) {
        if ($normalized['panel'][$key] !== '') {
            $panelEmpty = false;
            break;
        }
    }

    if ($panelEmpty && $normalized['items'] === []) {
        if (is_file($path)) {
            return unlink($path);
        }
        return true;
    }

    if (!ensure_artifacts_dir($dir)) {
        return false;
    }

    return file_put_contents($path, $md) !== false;
}

function phase1_suggestions_path(string $dir): string
{
    return artifact_path($dir, 'phase1-suggestions.md');
}

/**
 * Normalize shorthand token keys (trim; preserve display casing from first write).
 */
function phase1_shorthand_key(string $token): string
{
    return trim($token);
}

/**
 * @param mixed $data
 * @return array{
 *   shorthands: array<string, string>,
 *   enrichments: array<string, string>,
 *   ideas: array<string, string>,
 *   lines: array<string, string>
 * }
 */
function normalize_phase1_suggestions($data): array
{
    $out = [
        'shorthands' => [],
        'enrichments' => [],
        'ideas' => [],
        'lines' => [],
    ];
    if (!is_array($data)) {
        return $out;
    }

    $shorthands = $data['shorthands'] ?? null;
    if (is_array($shorthands)) {
        $seen = [];
        foreach ($shorthands as $token => $text) {
            $key = phase1_shorthand_key((string) $token);
            if ($key === '') {
                continue;
            }
            $body = trim((string) $text);
            if ($body === '') {
                continue;
            }
            $fold = strtolower($key);
            if (isset($seen[$fold])) {
                continue;
            }
            $seen[$fold] = true;
            $out['shorthands'][$key] = $body;
        }
    }

    $enrichments = $data['enrichments'] ?? null;
    if (is_array($enrichments)) {
        foreach ($enrichments as $id => $text) {
            $itemId = trim((string) $id);
            if ($itemId === '' || !preg_match('/^.+:\d+$/', $itemId)) {
                continue;
            }
            $body = trim((string) $text);
            if ($body === '') {
                continue;
            }
            $out['enrichments'][$itemId] = $body;
        }
    }

    $ideas = $data['ideas'] ?? null;
    if (is_array($ideas)) {
        foreach ($ideas as $id => $text) {
            $itemId = trim((string) $id);
            if (preg_match('/^(.+):(\d+)-(\d+)$/', $itemId, $match) !== 1) {
                continue;
            }
            $start = (int) $match[2];
            $end = (int) $match[3];
            if ($start < 1 || $end < $start) {
                continue;
            }
            $body = trim((string) $text);
            if ($body === '') {
                continue;
            }
            $out['ideas'][$match[1] . ':' . $start . '-' . $end] = $body;
        }
    }

    $lines = $data['lines'] ?? null;
    if (is_array($lines)) {
        foreach ($lines as $id => $text) {
            $itemId = trim((string) $id);
            if ($itemId === '' || preg_match('/^.+:\d+$/', $itemId) !== 1) {
                continue;
            }
            $body = trim((string) $text);
            if ($body === '') {
                continue;
            }
            $out['lines'][$itemId] = $body;
        }
    }

    return $out;
}

/**
 * Case-insensitive shorthand lookup.
 *
 * @param array{shorthands: array<string, string>, enrichments: array<string, string>, ideas?: array<string, string>, lines?: array<string, string>} $suggestions
 */
function phase1_shorthand_suggestion(array $suggestions, string $token): string
{
    $key = phase1_shorthand_key($token);
    if ($key === '') {
        return '';
    }
    if (isset($suggestions['shorthands'][$key])) {
        return (string) $suggestions['shorthands'][$key];
    }
    $fold = strtolower($key);
    foreach ($suggestions['shorthands'] as $stored => $text) {
        if (strtolower((string) $stored) === $fold) {
            return (string) $text;
        }
    }
    return '';
}

/**
 * @return array{
 *   shorthands: array<string, string>,
 *   enrichments: array<string, string>,
 *   ideas: array<string, string>,
 *   lines: array<string, string>
 * }
 */
function parse_phase1_suggestions_md(string $raw): array
{
    $out = [
        'shorthands' => [],
        'enrichments' => [],
        'ideas' => [],
        'lines' => [],
    ];

    $raw = str_replace(["\r\n", "\r"], "\n", $raw);
    $lines = explode("\n", $raw);
    $section = null; // 'shorthand:{token}' | 'enrichment:{file:line}' | 'idea:{file:start-end}' | 'line:{file:line}'
    $buf = [];

    $flush = static function () use (&$section, &$buf, &$out): void {
        if ($section === null) {
            $buf = [];
            return;
        }
        $text = trim(implode("\n", $buf));
        $buf = [];
        if ($text === '') {
            return;
        }
        if (strpos($section, 'shorthand:') === 0) {
            $token = phase1_shorthand_key(substr($section, 10));
            if ($token !== '') {
                $out['shorthands'][$token] = $text;
            }
            return;
        }
        if (strpos($section, 'enrichment:') === 0) {
            $id = trim(substr($section, 11));
            if ($id !== '') {
                $out['enrichments'][$id] = $text;
            }
            return;
        }
        if (strpos($section, 'idea:') === 0) {
            $id = trim(substr($section, 5));
            if ($id !== '') {
                $out['ideas'][$id] = $text;
            }
            return;
        }
        if (strpos($section, 'line:') === 0) {
            $id = trim(substr($section, 5));
            if ($id !== '') {
                $out['lines'][$id] = $text;
            }
        }
    };

    foreach ($lines as $line) {
        if (preg_match('/^##\s+Shorthand:\s*(.+?)\s*$/i', $line, $m)) {
            $flush();
            $section = 'shorthand:' . phase1_shorthand_key($m[1]);
            continue;
        }
        if (preg_match('/^##\s+Enrichment:\s*(.+?)\s*$/i', $line, $m)) {
            $flush();
            $section = 'enrichment:' . trim($m[1]);
            continue;
        }
        if (preg_match('/^##\s+Idea:\s*(.+?)\s*$/i', $line, $m)) {
            $flush();
            $section = 'idea:' . trim($m[1]);
            continue;
        }
        if (preg_match('/^##\s+Line:\s*(.+?)\s*$/i', $line, $m)) {
            $flush();
            $section = 'line:' . trim($m[1]);
            continue;
        }
        if (preg_match('/^#\s+/', $line) && $section === null) {
            continue;
        }
        if ($section !== null) {
            $buf[] = $line;
        }
    }
    $flush();

    return normalize_phase1_suggestions($out);
}

/**
 * @param array{shorthands: array<string, string>, enrichments: array<string, string>, ideas?: array<string, string>, lines?: array<string, string>} $data
 */
function format_phase1_suggestions_md(array $data): string
{
    $data = normalize_phase1_suggestions($data);
    $parts = ['# Phase 1 suggestions', ''];

    foreach ($data['shorthands'] as $token => $text) {
        $parts[] = '## Shorthand: ' . $token;
        $parts[] = '';
        $parts[] = $text;
        $parts[] = '';
    }

    foreach ($data['enrichments'] as $id => $text) {
        $parts[] = '## Enrichment: ' . $id;
        $parts[] = '';
        $parts[] = $text;
        $parts[] = '';
    }

    foreach ($data['ideas'] as $id => $text) {
        $parts[] = '## Idea: ' . $id;
        $parts[] = '';
        $parts[] = $text;
        $parts[] = '';
    }

    foreach ($data['lines'] as $id => $text) {
        $parts[] = '## Line: ' . $id;
        $parts[] = '';
        $parts[] = $text;
        $parts[] = '';
    }

    $md = rtrim(implode("\n", $parts));
    return $md === '# Phase 1 suggestions' ? "# Phase 1 suggestions\n" : $md . "\n";
}

/**
 * @return array{
 *   shorthands: array<string, string>,
 *   enrichments: array<string, string>,
 *   ideas: array<string, string>,
 *   lines: array<string, string>
 * }
 */
function load_phase1_suggestions(string $dir): array
{
    $path = phase1_suggestions_path($dir);
    if (!is_file($path)) {
        return normalize_phase1_suggestions(null);
    }
    $raw = file_get_contents($path);
    if ($raw === false) {
        return normalize_phase1_suggestions(null);
    }
    return parse_phase1_suggestions_md($raw);
}

/**
 * @param array<string, mixed> $data
 */
function save_phase1_suggestions(string $dir, array $data): bool
{
    $normalized = normalize_phase1_suggestions($data);
    $md = format_phase1_suggestions_md($normalized);
    $path = phase1_suggestions_path($dir);

    if (
        $normalized['shorthands'] === []
        && $normalized['enrichments'] === []
        && $normalized['ideas'] === []
        && $normalized['lines'] === []
    ) {
        if (is_file($path)) {
            return unlink($path);
        }
        return true;
    }

    if (!ensure_artifacts_dir($dir)) {
        return false;
    }

    return file_put_contents($path, $md) !== false;
}

function phase1_regions_path(string $dir): string
{
    return artifact_path($dir, 'phase1-regions.md');
}

/**
 * @param mixed $value
 * @return list<int>
 */
function phase1_region_line_list($value): array
{
    if (is_string($value)) {
        $value = preg_split('/\R/', $value) ?: [];
    }
    if (!is_array($value)) {
        return [];
    }
    $nums = [];
    foreach ($value as $n) {
        if (is_string($n)) {
            $n = trim($n);
        }
        if (!is_numeric($n)) {
            continue;
        }
        $n = (int) $n;
        if ($n > 0) {
            $nums[$n] = $n;
        }
    }
    $list = array_values($nums);
    sort($list, SORT_NUMERIC);

    return $list;
}

/**
 * @param mixed $data
 * @return array<string, array{splits: list<int>, joins: list<int>, deletes: list<int>}>
 */
function normalize_phase1_regions($data): array
{
    $out = [];
    if (!is_array($data)) {
        return $out;
    }
    $files = $data['files'] ?? null;
    if (!is_array($files)) {
        return $out;
    }
    foreach ($files as $name => $row) {
        if (!is_string($name) || !is_array($row)) {
            continue;
        }
        $name = basename(str_replace('\\', '/', trim($name)));
        if ($name === '' || $name === '.' || $name === '..') {
            continue;
        }
        $deletes = phase1_region_line_list($row['deletes'] ?? []);
        $splits = array_values(array_diff(phase1_region_line_list($row['splits'] ?? []), $deletes));
        $joins = array_values(array_diff(phase1_region_line_list($row['joins'] ?? []), $deletes));
        $splits = array_values(array_diff($splits, $joins));
        if ($splits === [] && $joins === [] && $deletes === []) {
            continue;
        }
        $out[$name] = [
            'splits' => $splits,
            'joins' => $joins,
            'deletes' => $deletes,
        ];
    }
    ksort($out, SORT_NATURAL | SORT_FLAG_CASE);

    return $out;
}

function parse_phase1_regions_md(string $raw): array
{
    $files = [];
    $file = '';
    $section = '';
    $lines = preg_split('/\R/', $raw) ?: [];
    foreach ($lines as $line) {
        if (preg_match('/^## File:\s*(.+?)\s*$/', $line, $m) === 1) {
            $file = basename(str_replace('\\', '/', trim($m[1])));
            $section = '';
            if ($file !== '' && $file !== '.' && $file !== '..' && !isset($files[$file])) {
                $files[$file] = ['splits' => [], 'joins' => [], 'deletes' => []];
            }
            continue;
        }
        if ($file === '' || !isset($files[$file])) {
            continue;
        }
        if (preg_match('/^### Splits\s*$/', $line) === 1) {
            $section = 'splits';
            continue;
        }
        if (preg_match('/^### Joins\s*$/', $line) === 1) {
            $section = 'joins';
            continue;
        }
        if (preg_match('/^### Deletes\s*$/', $line) === 1) {
            $section = 'deletes';
            continue;
        }
        if ($section === '' || preg_match('/^\d+$/', trim($line)) !== 1) {
            continue;
        }
        $files[$file][$section][] = (int) trim($line);
    }

    return normalize_phase1_regions(['files' => $files]);
}

/**
 * @param array<string, array{splits: list<int>, joins: list<int>, deletes: list<int>}> $data
 */
function format_phase1_regions_md(array $data): string
{
    $data = normalize_phase1_regions(['files' => $data]);
    $parts = [
        '# Phase 1 regions',
        '',
        'Corrections when a note boundary is wrong. A split starts a new note at that source line. A join keeps that source line in the previous note. A delete keeps that source line out of every phase. The note file itself is unchanged.',
        '',
    ];
    foreach ($data as $name => $row) {
        $parts[] = '## File: ' . $name;
        $parts[] = '';
        $parts[] = '### Splits';
        $parts[] = '';
        foreach ($row['splits'] as $n) {
            $parts[] = (string) $n;
        }
        if ($row['splits'] === []) {
            $parts[] = '';
        }
        $parts[] = '';
        $parts[] = '### Joins';
        $parts[] = '';
        foreach ($row['joins'] as $n) {
            $parts[] = (string) $n;
        }
        $parts[] = '';
        $parts[] = '### Deletes';
        $parts[] = '';
        foreach ($row['deletes'] as $n) {
            $parts[] = (string) $n;
        }
        $parts[] = '';
    }

    return rtrim(implode("\n", $parts)) . "\n";
}

/**
 * @return array<string, array{splits: list<int>, joins: list<int>, deletes: list<int>}>
 */
function load_phase1_regions(string $dir): array
{
    $path = phase1_regions_path($dir);
    if (!is_file($path)) {
        return [];
    }
    $raw = file_get_contents($path);
    if (!is_string($raw) || trim($raw) === '') {
        return [];
    }

    return parse_phase1_regions_md($raw);
}

/**
 * @param array<string, array{splits: list<int>, joins: list<int>, deletes?: list<int>}> $data
 */
function save_phase1_regions(string $dir, array $data): bool
{
    $normalized = normalize_phase1_regions(['files' => $data]);
    $path = phase1_regions_path($dir);
    if ($normalized === []) {
        if (is_file($path)) {
            return unlink($path);
        }

        return true;
    }

    if (!ensure_artifacts_dir($dir)) {
        return false;
    }

    return file_put_contents($path, format_phase1_regions_md($normalized)) !== false;
}

function phase1_links_path(string $dir): string
{
    return artifact_path($dir, 'phase1-links.md');
}

/**
 * @return array{file: string, start: int, end: int}|null
 */
function phase1_link_ref_parse(string $raw): ?array
{
    $raw = trim($raw);
    if (preg_match('/^(.+):(\d+)-(\d+)$/u', $raw, $m) !== 1) {
        return null;
    }
    $file = basename(str_replace('\\', '/', trim($m[1])));
    $start = (int) $m[2];
    $end = (int) $m[3];
    if ($file === '' || $file === '.' || $file === '..' || $start < 1 || $end < $start) {
        return null;
    }

    return ['file' => $file, 'start' => $start, 'end' => $end];
}

/**
 * @param array{file: string, start: int, end: int} $ref
 */
function phase1_link_ref_format(array $ref): string
{
    return $ref['file'] . ':' . (int) $ref['start'] . '-' . (int) $ref['end'];
}

/**
 * @param array{file: string, start: int, end: int} $a
 * @param array{file: string, start: int, end: int} $b
 */
function phase1_link_ref_same(array $a, array $b): bool
{
    return $a['file'] === $b['file'] && (int) $a['start'] === (int) $b['start'] && (int) $a['end'] === (int) $b['end'];
}

function phase1_link_why(string $raw): string
{
    $raw = trim(preg_replace('/\s+/u', ' ', $raw) ?? '');
    if (function_exists('mb_substr')) {
        return mb_substr($raw, 0, 400);
    }

    return substr($raw, 0, 400);
}

/**
 * @param mixed $data
 * @return array{
 *   connections: list<array{parent: array{file: string, start: int, end: int}, why: string, related: list<array{file: string, start: int, end: int, why: string}>}>,
 *   merged: list<array{survivor: array{file: string, start: int, end: int}, part: array{file: string, start: int, end: int}, place: string}>
 * }
 */
function normalize_phase1_links($data): array
{
    $connections = [];
    $merged = [];
    if (!is_array($data)) {
        return ['connections' => [], 'merged' => []];
    }

    $seenChild = [];
    foreach ($data['connections'] ?? [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $parent = phase1_link_ref_parse(phase1_link_ref_format_or_raw($row['parent'] ?? null));
        if ($parent === null) {
            continue;
        }
        $related = [];
        $relatedRows = $row['related'] ?? [];
        if (!is_array($relatedRows)) {
            continue;
        }
        foreach ($relatedRows as $child) {
            if (!is_array($child)) {
                continue;
            }
            $ref = phase1_link_ref_parse(phase1_link_ref_format_or_raw($child));
            if ($ref === null || phase1_link_ref_same($ref, $parent)) {
                continue;
            }
            $key = phase1_link_ref_format($ref);
            if (isset($seenChild[$key])) {
                continue;
            }
            $seenChild[$key] = true;
            $related[] = [
                'file' => $ref['file'],
                'start' => $ref['start'],
                'end' => $ref['end'],
                'why' => phase1_link_why((string) ($child['why'] ?? '')),
            ];
        }
        if ($related === []) {
            continue;
        }
        $parentKey = phase1_link_ref_format($parent);
        if (isset($connections[$parentKey])) {
            foreach ($related as $child) {
                $connections[$parentKey]['related'][] = $child;
            }
            continue;
        }
        $connections[$parentKey] = [
            'parent' => $parent,
            'why' => phase1_link_why((string) ($row['why'] ?? '')),
            'related' => $related,
        ];
    }

    $seenPart = [];
    foreach ($data['merged'] ?? [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $survivor = phase1_link_ref_parse(phase1_link_ref_format_or_raw($row['survivor'] ?? null));
        $part = phase1_link_ref_parse(phase1_link_ref_format_or_raw($row['part'] ?? null));
        if ($survivor === null || $part === null || phase1_link_ref_same($survivor, $part)) {
            continue;
        }
        $place = (string) ($row['place'] ?? '');
        if ($place !== 'top' && $place !== 'bottom') {
            continue;
        }
        $partKey = phase1_link_ref_format($part);
        if (isset($seenPart[$partKey])) {
            continue;
        }
        $seenPart[$partKey] = true;
        $merged[] = [
            'survivor' => $survivor,
            'part' => $part,
            'place' => $place,
        ];
    }

    return [
        'connections' => array_values($connections),
        'merged' => $merged,
    ];
}

/**
 * @param mixed $ref
 */
function phase1_link_ref_format_or_raw($ref): string
{
    if (is_string($ref)) {
        return $ref;
    }
    if (!is_array($ref)) {
        return '';
    }
    if (isset($ref['file'], $ref['start'], $ref['end'])) {
        $file = basename(str_replace('\\', '/', trim((string) $ref['file'])));
        return $file . ':' . (int) $ref['start'] . '-' . (int) $ref['end'];
    }

    return '';
}

function parse_phase1_links_md(string $raw): array
{
    $connections = [];
    $merged = [];
    $mode = '';
    $current = null;
    $related = null;
    $merge = null;
    $lines = preg_split('/\R/u', $raw) ?: [];
    $flushRelated = static function () use (&$current, &$related): void {
        if ($current === null || $related === null || !isset($related['file'])) {
            $related = null;
            return;
        }
        $current['related'][] = $related;
        $related = null;
    };
    $flushConnection = static function () use (&$connections, &$current, &$related, $flushRelated): void {
        $flushRelated();
        if ($current !== null && ($current['related'] ?? []) !== []) {
            $connections[] = $current;
        }
        $current = null;
    };
    $flushMerge = static function () use (&$merged, &$merge): void {
        if ($merge !== null && isset($merge['survivor'], $merge['part'], $merge['place'])) {
            $merged[] = $merge;
        }
        $merge = null;
    };

    foreach ($lines as $line) {
        if (preg_match('/^## Connection\s*$/u', $line) === 1) {
            $flushConnection();
            $flushMerge();
            $mode = 'connection';
            $current = ['parent' => '', 'why' => '', 'related' => []];
            continue;
        }
        if (preg_match('/^## Merged\s*$/u', $line) === 1) {
            $flushConnection();
            $flushMerge();
            $mode = 'merged';
            $merge = ['survivor' => '', 'part' => '', 'place' => ''];
            continue;
        }
        if (preg_match('/^### Related\s*$/u', $line) === 1 && $mode === 'connection' && $current !== null) {
            $flushRelated();
            $related = ['file' => '', 'why' => ''];
            continue;
        }
        if (preg_match('/^parent:\s*(.+)$/u', $line, $m) === 1 && $mode === 'connection' && $current !== null && $related === null) {
            $current['parent'] = trim($m[1]);
            continue;
        }
        if (preg_match('/^file:\s*(.+)$/u', $line, $m) === 1 && $related !== null) {
            $related['file'] = trim($m[1]);
            continue;
        }
        if (preg_match('/^why:\s*(.*)$/u', $line, $m) === 1) {
            if ($related !== null) {
                $related['why'] = trim($m[1]);
            } elseif ($current !== null && $mode === 'connection') {
                $current['why'] = trim($m[1]);
            }
            continue;
        }
        if ($mode === 'merged' && $merge !== null) {
            if (preg_match('/^survivor:\s*(.+)$/u', $line, $m) === 1) {
                $merge['survivor'] = trim($m[1]);
                continue;
            }
            if (preg_match('/^part:\s*(.+)$/u', $line, $m) === 1) {
                $merge['part'] = trim($m[1]);
                continue;
            }
            if (preg_match('/^place:\s*(top|bottom)\s*$/u', $line, $m) === 1) {
                $merge['place'] = $m[1];
            }
        }
    }
    $flushConnection();
    $flushMerge();

    $normalizedConnections = [];
    foreach ($connections as $row) {
        $parent = phase1_link_ref_parse((string) ($row['parent'] ?? ''));
        if ($parent === null) {
            continue;
        }
            $related = [];
            foreach (is_array($row['related'] ?? null) ? $row['related'] : [] as $child) {
                if (!is_array($child)) {
                    continue;
                }
                $ref = phase1_link_ref_parse((string) ($child['file'] ?? ''));
                if ($ref === null) {
                    continue;
                }
                $related[] = [
                    'file' => $ref['file'],
                    'start' => $ref['start'],
                    'end' => $ref['end'],
                    'why' => (string) ($child['why'] ?? ''),
                ];
            }
            $normalizedConnections[] = [
                'parent' => $parent,
                'why' => (string) ($row['why'] ?? ''),
                'related' => $related,
            ];
    }
    $normalizedMerged = [];
    foreach ($merged as $row) {
        $survivor = phase1_link_ref_parse((string) ($row['survivor'] ?? ''));
        $part = phase1_link_ref_parse((string) ($row['part'] ?? ''));
        if ($survivor === null || $part === null) {
            continue;
        }
        $normalizedMerged[] = [
            'survivor' => $survivor,
            'part' => $part,
            'place' => (string) ($row['place'] ?? ''),
        ];
    }

    return normalize_phase1_links([
        'connections' => $normalizedConnections,
        'merged' => $normalizedMerged,
    ]);
}

/**
 * @param array{connections: list<array<string, mixed>>, merged: list<array<string, mixed>>} $data
 */
function format_phase1_links_md(array $data): string
{
    $data = normalize_phase1_links($data);
    $parts = [
        '# Phase 1 links',
        '',
        'Connections the skill found between notes. The parent is the note a related note may belong with. The app shows each related note in the Phase 1 preview carousel.',
        '',
        'A merge the user confirms is listed under Merged. Source files stay unchanged. The part’s lines go at the top or the bottom of the survivor when the notes are organized. Do not offer that pair as a connection again.',
        '',
    ];
    foreach ($data['connections'] as $row) {
        $parts[] = '## Connection';
        $parts[] = '';
        $parts[] = 'parent: ' . phase1_link_ref_format($row['parent']);
        $parts[] = '';
        if (($row['why'] ?? '') !== '') {
            $parts[] = 'why: ' . $row['why'];
            $parts[] = '';
        }
        foreach ($row['related'] as $child) {
            $parts[] = '### Related';
            $parts[] = '';
            $parts[] = 'file: ' . phase1_link_ref_format($child);
            $parts[] = '';
            if (($child['why'] ?? '') !== '') {
                $parts[] = 'why: ' . $child['why'];
                $parts[] = '';
            }
        }
    }
    foreach ($data['merged'] as $row) {
        $parts[] = '## Merged';
        $parts[] = '';
        $parts[] = 'survivor: ' . phase1_link_ref_format($row['survivor']);
        $parts[] = '';
        $parts[] = 'part: ' . phase1_link_ref_format($row['part']);
        $parts[] = '';
        $parts[] = 'place: ' . $row['place'];
        $parts[] = '';
    }

    return rtrim(implode("\n", $parts)) . "\n";
}

/**
 * @return array{connections: list<array<string, mixed>>, merged: list<array<string, mixed>>}
 */
function load_phase1_links(string $dir): array
{
    $path = phase1_links_path($dir);
    if (!is_file($path)) {
        return normalize_phase1_links(null);
    }
    $raw = file_get_contents($path);
    if (!is_string($raw) || trim($raw) === '') {
        return normalize_phase1_links(null);
    }

    return parse_phase1_links_md($raw);
}

/**
 * @param array{connections?: mixed, merged?: mixed} $data
 */
function save_phase1_links(string $dir, array $data): bool
{
    $normalized = normalize_phase1_links($data);
    $path = phase1_links_path($dir);
    if ($normalized['connections'] === [] && $normalized['merged'] === []) {
        if (is_file($path)) {
            return unlink($path);
        }

        return true;
    }

    if (!ensure_artifacts_dir($dir)) {
        return false;
    }

    return file_put_contents($path, format_phase1_links_md($normalized)) !== false;
}

/**
 * Diff the note starts the user wants against automatic boundaries.
 *
 * @param list<array<string, mixed>> $lines
 * @param list<mixed> $starts
 * @param list<int> $deletes
 * @return array{splits: list<int>, joins: list<int>, deletes: list<int>}
 */
function phase1_region_overrides_from_starts(array $lines, array $starts, array $deletes = []): array
{
    $deleteSet = [];
    foreach (phase1_region_line_list($deletes) as $n) {
        $deleteSet[$n] = true;
    }
    $auto = phase1_thoughts($lines, ['deletes' => array_keys($deleteSet)]);
    $autoStarts = [];
    foreach ($auto['thoughts'] as $thought) {
        $autoStarts[(int) $thought['start']] = true;
    }
    $valid = [];
    foreach ($lines as $i => $line) {
        if (!is_array($line)) {
            continue;
        }
        $n = (int) ($line['n'] ?? ($i + 1));
        if ($n > 0) {
            $valid[$n] = true;
        }
    }
    $want = [];
    foreach ($starts as $n) {
        $n = (int) $n;
        if ($n > 0 && isset($valid[$n]) && !isset($deleteSet[$n])) {
            $want[$n] = true;
        }
    }
    if ($autoStarts !== []) {
        $want[(int) min(array_keys($autoStarts))] = true;
    }
    $splitList = [];
    $joinList = [];
    foreach (array_keys($want) as $n) {
        if (!isset($autoStarts[$n])) {
            $splitList[] = (int) $n;
        }
    }
    foreach (array_keys($autoStarts) as $n) {
        if (!isset($want[$n])) {
            $joinList[] = (int) $n;
        }
    }
    sort($splitList, SORT_NUMERIC);
    sort($joinList, SORT_NUMERIC);

    return [
        'splits' => $splitList,
        'joins' => $joinList,
        'deletes' => array_keys($deleteSet),
    ];
}

/**
 * @param array<string, array{splits?: list<int>, joins?: list<int>, deletes?: list<int>}> $regions
 * @return array<string, array<int, true>>
 */
function phase1_delete_index(array $regions): array
{
    $index = [];
    foreach ($regions as $file => $row) {
        if (!is_array($row)) {
            continue;
        }
        foreach ($row['deletes'] ?? [] as $n) {
            $n = (int) $n;
            if ($n > 0) {
                $index[(string) $file][$n] = true;
            }
        }
    }

    return $index;
}

/**
 * @return array{file: string, lines: list<int>}
 */
function parse_source_ref(string $src): array
{
    $src = trim($src);
    if (preg_match('/^(.+):(\d+)(?:-(\d+))?$/', $src, $m) !== 1) {
        return ['file' => '', 'lines' => []];
    }
    $file = basename(str_replace('\\', '/', $m[1]));
    if ($file === '' || $file === '.' || $file === '..') {
        return ['file' => '', 'lines' => []];
    }
    $start = (int) $m[2];
    $end = isset($m[3]) && $m[3] !== '' ? (int) $m[3] : $start;
    if ($start < 1) {
        return ['file' => '', 'lines' => []];
    }
    if ($end < $start) {
        $swap = $start;
        $start = $end;
        $end = $swap;
    }
    if ($end - $start > 5000) {
        $end = $start + 5000;
    }
    $lines = [];
    for ($n = $start; $n <= $end; $n++) {
        $lines[] = $n;
    }

    return ['file' => $file, 'lines' => $lines];
}

/**
 * @param array{tasks?: list<array<string, mixed>>, reference?: list<array<string, mixed>>, articleCandidates?: list<array<string, mixed>>} $organized
 * @return array<string, array<string, mixed>>
 */
function organized_item_index(array $organized): array
{
    $byId = [];
    foreach (phase2_bucket_keys() as $bucket) {
        $items = $organized[$bucket] ?? [];
        if (!is_array($items)) {
            continue;
        }
        foreach ($items as $item) {
            if (!is_array($item)) {
                continue;
            }
            $id = trim((string) ($item['id'] ?? ''));
            if ($id === '') {
                continue;
            }
            $byId[$id] = $item;
        }
    }

    return $byId;
}

/**
 * @param array{tasks?: list<array<string, mixed>>, reference?: list<array<string, mixed>>, articleCandidates?: list<array<string, mixed>>} $organized
 * @return array<string, array<int, true>>
 */
function source_lines_used_by(array $organized): array
{
    $used = [];
    foreach (organized_item_index($organized) as $item) {
        $sources = $item['sources'] ?? [];
        if (!is_array($sources)) {
            continue;
        }
        foreach ($sources as $src) {
            $parsed = parse_source_ref((string) $src);
            if ($parsed['file'] === '') {
                continue;
            }
            foreach ($parsed['lines'] as $n) {
                $used[$parsed['file']][$n] = true;
            }
        }
    }

    return $used;
}

/**
 * Source lines that disappeared with a removed card and are not still cited.
 *
 * @param array{tasks?: list<array<string, mixed>>, reference?: list<array<string, mixed>>, articleCandidates?: list<array<string, mixed>>} $before
 * @param array{tasks?: list<array<string, mixed>>, reference?: list<array<string, mixed>>, articleCandidates?: list<array<string, mixed>>} $after
 * @return array{files: array<string, array<int, true>>, ids: list<string>}
 */
function removed_item_lines(array $before, array $after): array
{
    $beforeItems = organized_item_index($before);
    $afterItems = organized_item_index($after);
    $usedAfter = source_lines_used_by($after);
    $files = [];
    $ids = [];
    foreach ($beforeItems as $id => $item) {
        if (isset($afterItems[$id])) {
            continue;
        }
        $ids[] = $id;
        $sources = $item['sources'] ?? [];
        if (!is_array($sources)) {
            continue;
        }
        foreach ($sources as $src) {
            $parsed = parse_source_ref((string) $src);
            if ($parsed['file'] === '') {
                continue;
            }
            foreach ($parsed['lines'] as $n) {
                if (!empty($usedAfter[$parsed['file']][$n])) {
                    continue;
                }
                $files[$parsed['file']][$n] = true;
            }
        }
    }

    return ['files' => $files, 'ids' => $ids];
}

/**
 * @param array<string, array{splits?: list<int>, joins?: list<int>, deletes?: list<int>}> $regions
 * @param array<string, array<int, true>> $files
 * @return array<string, array{splits: list<int>, joins: list<int>, deletes: list<int>}>
 */
function merge_region_deletes(array $regions, array $files): array
{
    foreach ($files as $file => $lines) {
        $file = basename(str_replace('\\', '/', (string) $file));
        if ($file === '' || $file === '.' || $file === '..') {
            continue;
        }
        if (!isset($regions[$file]) || !is_array($regions[$file])) {
            $regions[$file] = ['splits' => [], 'joins' => [], 'deletes' => []];
        }
        $have = [];
        foreach ($regions[$file]['deletes'] ?? [] as $n) {
            $n = (int) $n;
            if ($n > 0) {
                $have[$n] = true;
            }
        }
        foreach ($lines as $n => $_) {
            $n = (int) $n;
            if ($n > 0) {
                $have[$n] = true;
            }
        }
        $list = array_keys($have);
        sort($list, SORT_NUMERIC);
        $regions[$file]['splits'] = phase1_region_line_list($regions[$file]['splits'] ?? []);
        $regions[$file]['joins'] = phase1_region_line_list($regions[$file]['joins'] ?? []);
        $regions[$file]['deletes'] = $list;
    }

    return $regions;
}

/**
 * @param array<string, mixed> $blame
 * @param array<string, array<int, true>> $files
 * @return array<string, mixed>
 */
function blame_mark_deleted(array $blame, array $files): array
{
    foreach ($files as $file => $lines) {
        if (!isset($blame[$file]) || !is_array($blame[$file])) {
            continue;
        }
        foreach ($blame[$file] as $i => $entry) {
            if (!is_array($entry)) {
                continue;
            }
            $n = (int) ($entry['n'] ?? 0);
            if ($n < 1 || empty($lines[$n])) {
                continue;
            }
            $entry['fate'] = 'dropped_user';
            $entry['to'] = [];
            $entry['comment'] = 'Deleted in the app.';
            $blame[$file][$i] = $entry;
        }
    }

    return $blame;
}

/**
 * @param array<string, mixed> $item
 * @param array<string, array<int, true>> $index
 */
function item_sources_fully_deleted(array $item, array $index): bool
{
    $sources = $item['sources'] ?? [];
    if (!is_array($sources) || $sources === []) {
        return false;
    }
    $saw = false;
    foreach ($sources as $src) {
        $parsed = parse_source_ref((string) $src);
        if ($parsed['file'] === '' || $parsed['lines'] === []) {
            return false;
        }
        $saw = true;
        foreach ($parsed['lines'] as $n) {
            if (empty($index[$parsed['file']][$n])) {
                return false;
            }
        }
    }

    return $saw;
}

/**
 * @param array{tasks: list<array<string, mixed>>, reference: list<array<string, mixed>>, articleCandidates: list<array<string, mixed>>} $organized
 * @param array<string, array{splits?: list<int>, joins?: list<int>, deletes?: list<int>}> $regions
 * @return array{tasks: list<array<string, mixed>>, reference: list<array<string, mixed>>, articleCandidates: list<array<string, mixed>>}
 */
function organized_hiding_deleted(array $organized, array $regions): array
{
    $index = phase1_delete_index($regions);
    $out = normalize_organized(null);
    foreach (phase2_bucket_keys() as $bucket) {
        foreach ($organized[$bucket] ?? [] as $item) {
            if (!is_array($item) || item_sources_fully_deleted($item, $index)) {
                continue;
            }
            $out[$bucket][] = $item;
        }
    }

    return $out;
}

/**
 * Remember removed cards as deleted ideas and mark their blame lines dropped.
 *
 * @param array{tasks: list<array<string, mixed>>, reference: list<array<string, mixed>>, articleCandidates: list<array<string, mixed>>} $before
 * @param array{tasks: list<array<string, mixed>>, reference: list<array<string, mixed>>, articleCandidates: list<array<string, mixed>>} $after
 * @param array<string, mixed> $blame
 * @return array<string, mixed>
 */
function persist_removed_ideas(string $dir, array $before, array $after, array $blame): array
{
    $removed = removed_item_lines($before, $after);
    if ($removed['files'] !== []) {
        $regions = merge_region_deletes(load_phase1_regions($dir), $removed['files']);
        save_phase1_regions($dir, $regions);
        $blame = blame_mark_deleted($blame, $removed['files']);
    }
    if ($removed['ids'] !== []) {
        $suggestions = load_phase2_suggestions($dir);
        $changed = false;
        foreach ($removed['ids'] as $id) {
            if (isset($suggestions['items'][$id])) {
                unset($suggestions['items'][$id]);
                $changed = true;
            }
        }
        if ($changed) {
            save_phase2_suggestions($dir, $suggestions);
        }
    }

    return $blame;
}

function snapshots_dir(): string
{
    return app_root() . '/snapshots';
}

function ensure_snapshots_dir(): bool
{
    $dir = snapshots_dir();
    if (is_dir($dir)) {
        return true;
    }
    return mkdir($dir, 0775, true);
}

/**
 * Safe snapshot file stem (no path segments).
 */
function sanitize_snapshot_id(string $id): string
{
    $id = trim($id);
    if ($id === '') {
        return '';
    }
    if (!preg_match('/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}$/', $id)) {
        return '';
    }
    return $id;
}

function snapshot_path(string $id): string
{
    $safe = sanitize_snapshot_id($id);
    if ($safe === '') {
        return '';
    }
    return snapshots_dir() . '/' . $safe . '.json';
}

/**
 * @return list<array{id: string, name: string, sourceFolder: string, createdAt: string}>
 */
function list_snapshots(): array
{
    $dir = snapshots_dir();
    if (!is_dir($dir)) {
        return [];
    }

    $out = [];
    foreach (scandir($dir) ?: [] as $name) {
        if ($name === '.' || $name === '..') {
            continue;
        }
        if (strtolower(pathinfo($name, PATHINFO_EXTENSION)) !== 'json') {
            continue;
        }
        $id = pathinfo($name, PATHINFO_FILENAME);
        $safe = sanitize_snapshot_id($id);
        if ($safe === '' || $safe !== $id) {
            continue;
        }
        $data = load_json_file($dir . '/' . $name);
        if ($data === null) {
            continue;
        }
        $createdAt = trim((string) ($data['createdAt'] ?? ''));
        $mtime = @filemtime($dir . '/' . $name);
        if ($createdAt === '' && $mtime !== false) {
            $createdAt = gmdate('c', $mtime);
        }
        $sourceFolder = trim((string) ($data['sourceFolder'] ?? ''));
        $label = trim((string) ($data['name'] ?? ''));
        if ($label === '') {
            $label = $sourceFolder !== '' ? $sourceFolder : $safe;
        }
        $out[] = [
            'id' => $safe,
            'name' => $label,
            'sourceFolder' => $sourceFolder,
            'createdAt' => $createdAt,
        ];
    }

    usort($out, static function (array $a, array $b): int {
        return strcmp((string) ($b['createdAt'] ?? ''), (string) ($a['createdAt'] ?? ''));
    });

    return $out;
}

/**
 * @return array<string, mixed>|null
 */
function load_snapshot(string $id): ?array
{
    $path = snapshot_path($id);
    if ($path === '' || !is_file($path)) {
        return null;
    }
    $data = load_json_file($path);
    if ($data === null) {
        return null;
    }

    $safe = sanitize_snapshot_id($id);
    $organized = normalize_organized(
        is_array($data['organized'] ?? null) ? $data['organized'] : []
    );
    $availableTags = collect_organized_tags($organized);
    $filterLayout = normalize_filter_layout(
        is_array($data['filterLayout'] ?? null) ? $data['filterLayout'] : [],
        $availableTags
    );
    $notebookOrder = normalize_notebook_order(
        $data['notebookOrder'] ?? [],
        $organized
    );

    $name = trim((string) ($data['name'] ?? ''));
    $sourceFolder = trim((string) ($data['sourceFolder'] ?? ''));
    $createdAt = trim((string) ($data['createdAt'] ?? ''));
    if ($name === '') {
        $name = $sourceFolder !== '' ? $sourceFolder : $safe;
    }

    return [
        'id' => $safe,
        'name' => $name,
        'sourceFolder' => $sourceFolder,
        'createdAt' => $createdAt,
        'organized' => $organized,
        'filterLayout' => $filterLayout,
        'notebookOrder' => $notebookOrder,
        'blame' => is_array($data['blame'] ?? null) ? $data['blame'] : [],
    ];
}

/**
 * Persist a Phase 3 snapshot from the current phase2 payload. Does not touch app.config.json.
 *
 * @param array<string, mixed> $phase2
 * @return array{ok: bool, error?: string, snapshot?: array{id: string, name: string, sourceFolder: string, createdAt: string, path: string}}
 */
function save_phase3_snapshot(string $sourceFolder, array $phase2, string $name = ''): array
{
    $sourceFolder = trim($sourceFolder);
    if ($sourceFolder === '') {
        return ['ok' => false, 'error' => 'No input folder to snapshot.'];
    }
    if (!ensure_snapshots_dir()) {
        return ['ok' => false, 'error' => 'Could not create snapshots/ folder.'];
    }

    $organized = normalize_organized(
        is_array($phase2['organized'] ?? null) ? $phase2['organized'] : []
    );
    $availableTags = collect_organized_tags($organized);
    $filterLayout = normalize_filter_layout(
        is_array($phase2['filterLayout'] ?? null) ? $phase2['filterLayout'] : [],
        $availableTags
    );
    $notebookOrder = normalize_notebook_order(
        $phase2['notebookOrder'] ?? [],
        $organized
    );
    $blame = is_array($phase2['blame'] ?? null) ? $phase2['blame'] : [];

    $label = trim($name);
    if ($label === '') {
        return ['ok' => false, 'error' => 'Enter a snapshot name.'];
    }
    $label = mb_substr($label, 0, 80);
    $labelKey = strtolower($label);
    foreach (list_snapshots() as $existingSnap) {
        if (strtolower((string) ($existingSnap['name'] ?? '')) === $labelKey) {
            return [
                'ok' => false,
                'error' => 'A snapshot named "' . $label . '" already exists. Choose a different name.',
            ];
        }
    }

    $stamp = gmdate('Ymd-His');
    $folderSlug = preg_replace('/[^a-zA-Z0-9._-]+/', '-', $sourceFolder) ?? 'folder';
    $folderSlug = trim($folderSlug, '-._');
    if ($folderSlug === '') {
        $folderSlug = 'folder';
    }
    $baseId = $folderSlug . '-' . $stamp;
    $id = sanitize_snapshot_id($baseId);
    if ($id === '') {
        return ['ok' => false, 'error' => 'Could not build a safe snapshot id.'];
    }
    $path = snapshot_path($id);
    $n = 1;
    while ($path !== '' && is_file($path) && $n < 50) {
        $id = sanitize_snapshot_id($baseId . '-' . $n);
        $path = snapshot_path($id);
        $n++;
    }
    if ($id === '' || $path === '' || is_file($path)) {
        return ['ok' => false, 'error' => 'Snapshot id collision — try again.'];
    }

    $createdAt = gmdate('c');
    $payload = [
        'id' => $id,
        'name' => $label,
        'sourceFolder' => $sourceFolder,
        'createdAt' => $createdAt,
        'organized' => $organized,
        'filterLayout' => $filterLayout,
        'notebookOrder' => $notebookOrder === [] ? new \stdClass() : $notebookOrder,
        'blame' => $blame,
    ];

    if (!save_json_file($path, $payload)) {
        return ['ok' => false, 'error' => 'Could not write snapshot file.'];
    }

    return [
        'ok' => true,
        'snapshot' => [
            'id' => $id,
            'name' => $label,
            'sourceFolder' => $sourceFolder,
            'createdAt' => $createdAt,
            'path' => 'snapshots/' . $id . '.json',
        ],
    ];
}

/**
 * Update an existing snapshot's organized / filterLayout / notebookOrder.
 * Does not touch app.config.json or live phase2.json.
 *
 * @param array<string, mixed> $phase2
 * @return array{ok: bool, error?: string, snapshot?: array{id: string, name: string, sourceFolder: string, createdAt: string, path: string}}
 */
function update_snapshot(string $id, array $phase2): array
{
    $safe = sanitize_snapshot_id($id);
    if ($safe === '') {
        return ['ok' => false, 'error' => 'Invalid snapshot id.'];
    }
    $path = snapshot_path($safe);
    if ($path === '' || !is_file($path)) {
        return ['ok' => false, 'error' => 'Snapshot not found.'];
    }

    $existing = load_json_file($path);
    if ($existing === null) {
        return ['ok' => false, 'error' => 'Could not read snapshot file.'];
    }

    $organized = normalize_organized(
        is_array($phase2['organized'] ?? null) ? $phase2['organized'] : []
    );
    $availableTags = collect_organized_tags($organized);
    $filterLayout = normalize_filter_layout(
        is_array($phase2['filterLayout'] ?? null) ? $phase2['filterLayout'] : [],
        $availableTags
    );
    $notebookOrder = normalize_notebook_order(
        $phase2['notebookOrder'] ?? [],
        $organized
    );

    $name = trim((string) ($existing['name'] ?? ''));
    $sourceFolder = trim((string) ($existing['sourceFolder'] ?? ''));
    $createdAt = trim((string) ($existing['createdAt'] ?? ''));
    if ($name === '') {
        $name = $sourceFolder !== '' ? $sourceFolder : $safe;
    }
    if ($createdAt === '') {
        $createdAt = gmdate('c');
    }
    $blame = is_array($existing['blame'] ?? null) ? $existing['blame'] : [];
    if (array_key_exists('blame', $phase2) && is_array($phase2['blame'])) {
        $blame = $phase2['blame'];
    }
    $beforeOrganized = normalize_organized(
        is_array($existing['organized'] ?? null) ? $existing['organized'] : []
    );
    $removedFromSnapshot = removed_item_lines($beforeOrganized, $organized);
    if ($removedFromSnapshot['files'] !== []) {
        $blame = blame_mark_deleted($blame, $removedFromSnapshot['files']);
    }

    $payload = [
        'id' => $safe,
        'name' => $name,
        'sourceFolder' => $sourceFolder,
        'createdAt' => $createdAt,
        'organized' => $organized,
        'filterLayout' => $filterLayout,
        'notebookOrder' => $notebookOrder === [] ? new \stdClass() : $notebookOrder,
        'blame' => $blame,
    ];

    if (!save_json_file($path, $payload)) {
        return ['ok' => false, 'error' => 'Could not write snapshot file.'];
    }

    return [
        'ok' => true,
        'snapshot' => [
            'id' => $safe,
            'name' => $name,
            'sourceFolder' => $sourceFolder,
            'createdAt' => $createdAt,
            'path' => 'snapshots/' . $safe . '.json',
        ],
    ];
}

/**
 * Rename a snapshot while preserving its stable file id and contents.
 *
 * @return array{ok: bool, error?: string, snapshot?: array{id: string, name: string, sourceFolder: string, createdAt: string, path: string}}
 */
function rename_snapshot(string $id, string $name): array
{
    $safe = sanitize_snapshot_id($id);
    $path = snapshot_path($safe);
    if ($safe === '' || $path === '' || !is_file($path)) {
        return ['ok' => false, 'error' => 'Snapshot not found.'];
    }

    $label = mb_substr(trim($name), 0, 80);
    if ($label === '') {
        return ['ok' => false, 'error' => 'Enter a snapshot name.'];
    }
    foreach (list_snapshots() as $existingSnap) {
        if ((string) ($existingSnap['id'] ?? '') !== $safe
            && strtolower((string) ($existingSnap['name'] ?? '')) === strtolower($label)) {
            return ['ok' => false, 'error' => 'A snapshot named "' . $label . '" already exists. Choose a different name.'];
        }
    }

    $payload = load_json_file($path);
    if ($payload === null) {
        return ['ok' => false, 'error' => 'Could not read snapshot file.'];
    }
    $payload['id'] = $safe;
    $payload['name'] = $label;
    if (!save_json_file($path, $payload)) {
        return ['ok' => false, 'error' => 'Could not write snapshot file.'];
    }

    $snapshot = load_snapshot($safe);
    if ($snapshot === null) {
        return ['ok' => false, 'error' => 'Could not reload renamed snapshot.'];
    }
    $snapshot['path'] = 'snapshots/' . $safe . '.json';
    return ['ok' => true, 'snapshot' => $snapshot];
}

/**
 * Delete one safely resolved snapshot file.
 *
 * @return array{ok: bool, error?: string}
 */
function delete_snapshot(string $id): array
{
    $safe = sanitize_snapshot_id($id);
    $path = snapshot_path($safe);
    if ($safe === '' || $path === '' || !is_file($path)) {
        return ['ok' => false, 'error' => 'Snapshot not found.'];
    }
    if (!unlink($path)) {
        return ['ok' => false, 'error' => 'Could not delete snapshot file.'];
    }
    return ['ok' => true];
}

require_once __DIR__ . '/phase1-files.php';
