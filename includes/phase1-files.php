<?php
declare(strict_types=1);

/**
 * Turn Phase 1 regions into real note files, and rename, merge, move, or reorder them.
 * Boundary divider lines that only separated regions are not copied. Line numbers in
 * phase1.json, suggestions, regions, and links follow the lines that move.
 */

/**
 * @param array<string, mixed>|null $phase1
 * @return list<array<string, mixed>>
 */
function phase1_file_lines(string $dir, string $file, ?array $phase1): array
{
    if ($phase1 !== null && isset($phase1['files'][$file]['lines']) && is_array($phase1['files'][$file]['lines'])) {
        return array_values($phase1['files'][$file]['lines']);
    }

    return raw_file_lines($dir . '/' . $file);
}

function phase1_file_reserved_names(): array
{
    return [
        'shorthands.md' => true,
    ];
}

/**
 * @return array{ok: true, name: string}|array{ok: false, error: string}
 */
function phase1_clean_note_filename(string $name, string $fallbackExt = '.md'): array
{
    $name = str_replace('\\', '/', trim($name));
    $name = basename($name);
    $name = str_replace(["\0", "\r", "\n", "\t"], '', $name);
    $name = trim($name);
    if ($name === '' || $name === '.' || $name === '..') {
        return ['ok' => false, 'error' => 'Enter a file name.'];
    }
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if ($ext === '') {
        $fallbackExt = strtolower($fallbackExt);
        if ($fallbackExt === '' || $fallbackExt[0] !== '.') {
            $fallbackExt = '.md';
        }
        $name .= $fallbackExt;
        $ext = ltrim($fallbackExt, '.');
    }
    if ($ext !== 'md' && $ext !== 'txt') {
        return ['ok' => false, 'error' => 'Use a .md or .txt name.'];
    }
    if (isset(phase1_file_reserved_names()[$name]) || str_starts_with($name, '.')) {
        return ['ok' => false, 'error' => 'That name is reserved.'];
    }
    if (strlen($name) > 180) {
        return ['ok' => false, 'error' => 'That name is too long.'];
    }

    return ['ok' => true, 'name' => $name];
}

function phase1_filename_from_preview(string $preview, string $ext, array &$taken): string
{
    $preview = trim((string) (preg_replace('/\s+/u', ' ', $preview) ?? ''));
    $preview = trim((string) (preg_replace('/[^\p{L}\p{N} ._()-]+/u', '', $preview) ?? ''));
    $preview = trim($preview, " .-_");
    if ($preview === '') {
        $preview = 'Note';
    }
    if (function_exists('mb_substr') && mb_strlen($preview) > 60) {
        $preview = rtrim(mb_substr($preview, 0, 60));
    } elseif (strlen($preview) > 60) {
        $preview = rtrim(substr($preview, 0, 60));
    }
    $preview = trim($preview, " .-_");
    if ($preview === '') {
        $preview = 'Note';
    }
    $ext = $ext === '.txt' ? '.txt' : '.md';
    $candidate = $preview . $ext;
    $n = 2;
    while (isset($taken[strtolower($candidate)])) {
        $candidate = $preview . ' ' . $n . $ext;
        $n++;
    }
    $taken[strtolower($candidate)] = true;

    return $candidate;
}

/**
 * @param list<array<string, mixed>> $lines
 * @param array{splits?: list<int>, joins?: list<int>, deletes?: list<int>} $overrides
 * @return list<array{rows: list<array<string, mixed>>, preview: string}>
 */
function phase1_region_groups(array $lines, array $overrides, string $file): array
{
    $pack = phase1_thoughts($lines, $overrides);
    $deleteSet = [];
    foreach ($overrides['deletes'] ?? [] as $n) {
        $n = (int) $n;
        if ($n > 0) {
            $deleteSet[$n] = true;
        }
    }
    if ($pack['thoughts'] === []) {
        $rows = [];
        foreach ($lines as $i => $line) {
            if (!is_array($line)) {
                continue;
            }
            $rows[] = phase1_stamp_row($line, $file, (int) ($line['n'] ?? ($i + 1)), isset($deleteSet[(int) ($line['n'] ?? ($i + 1))]));
        }

        return $rows === [] ? [] : [['rows' => $rows, 'preview' => 'Deleted notes']];
    }

    $indexThought = [];
    foreach ($pack['thoughts'] as $ti => $thought) {
        foreach ($thought['indexes'] as $idx) {
            $indexThought[(int) $idx] = $ti;
        }
    }
    $groups = [];
    foreach ($pack['thoughts'] as $thought) {
        $groups[] = [
            'rows' => [],
            'preview' => (string) ($thought['preview'] ?? ''),
        ];
    }
    $carry = [];
    $current = null;
    foreach ($lines as $i => $line) {
        if (!is_array($line)) {
            continue;
        }
        $n = (int) ($line['n'] ?? ($i + 1));
        $deleted = isset($deleteSet[$n]);
        if (isset($indexThought[$i])) {
            $current = $indexThought[$i];
            if ($carry !== []) {
                foreach ($carry as $carried) {
                    $groups[$current]['rows'][] = $carried;
                }
                $carry = [];
            }
            $groups[$current]['rows'][] = phase1_stamp_row($line, $file, $n, $deleted);
            continue;
        }
        if ($deleted) {
            $stamped = phase1_stamp_row($line, $file, $n, true);
            if ($current === null) {
                $carry[] = $stamped;
            } else {
                $groups[$current]['rows'][] = $stamped;
            }
        }
    }
    if ($carry !== [] && $groups !== []) {
        $groups[0]['rows'] = array_merge($carry, $groups[0]['rows']);
    }

    return $groups;
}

/**
 * @param array<string, mixed> $line
 * @return array<string, mixed>
 */
function phase1_stamp_row(array $line, string $file, int $n, bool $deleted): array
{
    $line['_fromFile'] = $file;
    $line['_fromN'] = $n;
    $line['_deleted'] = $deleted;

    return $line;
}

/**
 * @param list<array<string, mixed>> $rows
 * @return array{lines: list<array<string, mixed>>, map: list<array{fromFile: string, fromN: int, toN: int}>, start: int, deletes: list<int>}
 */
function phase1_place_group(array $rows, int $startN = 1): array
{
    $lines = [];
    $map = [];
    $deletes = [];
    $start = 0;
    $n = $startN;
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $fromFile = (string) ($row['_fromFile'] ?? '');
        $fromN = (int) ($row['_fromN'] ?? 0);
        $deleted = !empty($row['_deleted']);
        unset($row['_fromFile'], $row['_fromN'], $row['_deleted']);
        $row['n'] = $n;
        $lines[] = $row;
        if ($fromFile !== '' && $fromN > 0) {
            $map[] = ['fromFile' => $fromFile, 'fromN' => $fromN, 'toN' => $n];
        }
        if ($deleted) {
            $deletes[] = $n;
        } elseif ($start === 0) {
            $text = trim((string) ($row['text'] ?? ''));
            if ($text !== '' && !phase1_is_separator((string) ($row['text'] ?? ''))) {
                $start = $n;
            }
        }
        $n++;
    }
    if ($start === 0 && $lines !== []) {
        $start = (int) ($lines[0]['n'] ?? 1);
    }

    return ['lines' => $lines, 'map' => $map, 'start' => $start, 'deletes' => $deletes];
}

/**
 * @param list<array{rows: list<array<string, mixed>>, preview?: string}> $groups
 * @return array{lines: list<array<string, mixed>>, map: list<array{fromFile: string, fromN: int, toN: int}>, starts: list<int>, deletes: list<int>, text: string}
 */
function phase1_place_groups(array $groups): array
{
    $lines = [];
    $map = [];
    $starts = [];
    $deletes = [];
    foreach ($groups as $group) {
        $placed = phase1_place_group($group['rows'] ?? [], count($lines) + 1);
        if ($placed['lines'] === []) {
            continue;
        }
        if ($placed['start'] > 0) {
            $starts[] = $placed['start'];
        }
        foreach ($placed['deletes'] as $n) {
            $deletes[] = $n;
        }
        foreach ($placed['lines'] as $line) {
            $lines[] = $line;
        }
        foreach ($placed['map'] as $item) {
            $map[] = $item;
        }
    }
    $textParts = [];
    foreach ($lines as $line) {
        $textParts[] = (string) ($line['text'] ?? '');
    }

    return [
        'lines' => $lines,
        'map' => $map,
        'starts' => $starts,
        'deletes' => $deletes,
        'text' => $textParts === [] ? '' : implode("\n", $textParts) . "\n",
    ];
}

/**
 * @param array<string, array{splits: list<int>, joins: list<int>, deletes: list<int>}> $regions
 * @param array<string, true> $remove
 * @param array<string, array{lines: list<array<string, mixed>>, starts: list<int>, deletes: list<int>}> $written
 */
function phase1_regions_after_file_edit(array $regions, array $remove, array $written): array
{
    foreach (array_keys($remove) as $file) {
        unset($regions[$file]);
    }
    foreach ($written as $file => $placed) {
        $overrides = phase1_region_overrides_from_starts($placed['lines'], $placed['starts'], $placed['deletes']);
        if ($overrides['splits'] === [] && $overrides['joins'] === [] && $overrides['deletes'] === []) {
            unset($regions[$file]);
        } else {
            $regions[$file] = $overrides;
        }
    }

    return $regions;
}

/**
 * @param list<array{fromFile: string, fromN: int, toFile: string, toN: int}> $moves
 * @return array<string, array{file: string, n: int}>
 */
function phase1_move_index(array $moves): array
{
    $index = [];
    foreach ($moves as $move) {
        $index[$move['fromFile'] . "\0" . $move['fromN']] = [
            'file' => $move['toFile'],
            'n' => $move['toN'],
        ];
    }

    return $index;
}

/**
 * @param array<string, array{file: string, n: int}> $index
 * @return array{file: string, start: int, end: int}|null
 */
function phase1_remap_span(array $index, array $fromFiles, string $file, int $start, int $end): ?array
{
    if (!isset($fromFiles[$file])) {
        if ($file === '' || $start < 1 || $end < $start) {
            return null;
        }

        return ['file' => $file, 'start' => $start, 'end' => $end];
    }
    $a = $index[$file . "\0" . $start] ?? null;
    $b = $index[$file . "\0" . $end] ?? null;
    if ($a === null || $b === null || $a['file'] !== $b['file']) {
        return null;
    }
    $from = min($a['n'], $b['n']);
    $to = max($a['n'], $b['n']);

    return ['file' => $a['file'], 'start' => $from, 'end' => $to];
}

/**
 * @param array{shorthands: array<string, string>, enrichments: array<string, string>, ideas: array<string, string>, lines: array<string, string>} $suggestions
 * @param array<string, array{file: string, n: int}> $index
 * @return array{shorthands: array<string, string>, enrichments: array<string, string>, ideas: array<string, string>, lines: array<string, string>}
 */
function phase1_remap_suggestions(array $suggestions, array $index): array
{
    $fromFiles = phase1_move_from_files($index);
    $remapLineKey = static function (string $key) use ($index, $fromFiles): ?string {
        if (preg_match('/^(.+):(\d+)$/u', $key, $m) !== 1) {
            return $key;
        }
        if (!isset($fromFiles[$m[1]])) {
            return $key;
        }
        $hit = $index[$m[1] . "\0" . (int) $m[2]] ?? null;
        if ($hit === null) {
            return null;
        }

        return $hit['file'] . ':' . $hit['n'];
    };
    foreach (['enrichments', 'lines'] as $bucket) {
        $next = [];
        foreach ($suggestions[$bucket] ?? [] as $key => $text) {
            $mapped = $remapLineKey((string) $key);
            if ($mapped === null || trim((string) $text) === '') {
                continue;
            }
            $next[$mapped] = (string) $text;
        }
        $suggestions[$bucket] = $next;
    }
    $ideas = [];
    foreach ($suggestions['ideas'] ?? [] as $key => $text) {
        if (preg_match('/^(.+):(\d+)-(\d+)$/u', (string) $key, $m) !== 1) {
            continue;
        }
        $span = phase1_remap_span($index, $fromFiles, $m[1], (int) $m[2], (int) $m[3]);
        if ($span === null || trim((string) $text) === '') {
            continue;
        }
        $ideas[$span['file'] . ':' . $span['start'] . '-' . $span['end']] = (string) $text;
    }
    $suggestions['ideas'] = $ideas;

    return $suggestions;
}

/**
 * @param array{connections: list<array<string, mixed>>, merged: list<array<string, mixed>>} $links
 * @param array<string, array{file: string, n: int}> $index
 * @return array{connections: list<array<string, mixed>>, merged: list<array<string, mixed>>}
 */
function phase1_move_from_files(array $index): array
{
    $fromFiles = [];
    foreach (array_keys($index) as $key) {
        $file = strstr((string) $key, "\0", true);
        if (is_string($file) && $file !== '') {
            $fromFiles[$file] = true;
        }
    }

    return $fromFiles;
}

/**
 * @param array{connections: list<array<string, mixed>>, merged: list<array<string, mixed>>} $links
 * @param array<string, array{file: string, n: int}> $index
 * @return array{connections: list<array<string, mixed>>, merged: list<array<string, mixed>>}
 */
function phase1_remap_links(array $links, array $index): array
{
    $fromFiles = phase1_move_from_files($index);
    $connections = [];
    foreach ($links['connections'] ?? [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $parent = is_array($row['parent'] ?? null) ? $row['parent'] : null;
        if ($parent === null) {
            continue;
        }
        $mappedParent = phase1_remap_span(
            $index,
            $fromFiles,
            (string) ($parent['file'] ?? ''),
            (int) ($parent['start'] ?? 0),
            (int) ($parent['end'] ?? 0)
        );
        if ($mappedParent === null) {
            continue;
        }
        $related = [];
        foreach ($row['related'] ?? [] as $child) {
            if (!is_array($child)) {
                continue;
            }
            $mapped = phase1_remap_span(
                $index,
                $fromFiles,
                (string) ($child['file'] ?? ''),
                (int) ($child['start'] ?? 0),
                (int) ($child['end'] ?? 0)
            );
            if ($mapped === null) {
                continue;
            }
            $mapped['why'] = (string) ($child['why'] ?? '');
            $related[] = $mapped;
        }
        if ($related === []) {
            continue;
        }
        $connections[] = [
            'parent' => $mappedParent,
            'why' => (string) ($row['why'] ?? ''),
            'related' => $related,
        ];
    }
    $merged = [];
    foreach ($links['merged'] ?? [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $survivor = is_array($row['survivor'] ?? null) ? $row['survivor'] : null;
        $part = is_array($row['part'] ?? null) ? $row['part'] : null;
        if ($survivor === null || $part === null) {
            continue;
        }
        $mappedSurvivor = phase1_remap_span(
            $index,
            $fromFiles,
            (string) ($survivor['file'] ?? ''),
            (int) ($survivor['start'] ?? 0),
            (int) ($survivor['end'] ?? 0)
        );
        $mappedPart = phase1_remap_span(
            $index,
            $fromFiles,
            (string) ($part['file'] ?? ''),
            (int) ($part['start'] ?? 0),
            (int) ($part['end'] ?? 0)
        );
        if ($mappedSurvivor === null || $mappedPart === null) {
            continue;
        }
        $place = (string) ($row['place'] ?? 'bottom');
        $merged[] = [
            'survivor' => $mappedSurvivor,
            'part' => $mappedPart,
            'place' => $place === 'top' ? 'top' : 'bottom',
        ];
    }

    return normalize_phase1_links([
        'connections' => $connections,
        'merged' => $merged,
    ]);
}

/**
 * @param array<string, array{text: string, lines: list<array<string, mixed>>, starts: list<int>, deletes: list<int>}> $outputs
 * @param list<string> $remove
 * @param list<array{fromFile: string, fromN: int, toFile: string, toN: int}> $moves
 * @return array{ok: true, file: string}|array{ok: false, error: string}
 */
function phase1_commit_note_files(string $dir, array $outputs, array $remove, array $moves, string $openFile): array
{
    if ($outputs === []) {
        return ['ok' => false, 'error' => 'Nothing to write.'];
    }
    $removeSet = [];
    foreach ($remove as $name) {
        $removeSet[$name] = true;
    }
    $temps = [];
    foreach ($outputs as $name => $placed) {
        $tmp = $dir . '/.phase1-' . bin2hex(random_bytes(6)) . '.tmp';
        if (file_put_contents($tmp, $placed['text']) === false) {
            foreach ($temps as $path) {
                if (is_file($path)) {
                    unlink($path);
                }
            }

            return ['ok' => false, 'error' => 'Could not write a note file.'];
        }
        $temps[$name] = $tmp;
    }
    foreach ($temps as $name => $tmp) {
        if (!rename($tmp, $dir . '/' . $name)) {
            foreach ($temps as $left) {
                if (is_file($left)) {
                    unlink($left);
                }
            }

            return ['ok' => false, 'error' => 'Could not replace a note file.'];
        }
        unset($temps[$name]);
    }
    foreach (array_keys($removeSet) as $name) {
        if (isset($outputs[$name])) {
            continue;
        }
        $path = $dir . '/' . $name;
        if (is_file($path) && !unlink($path)) {
            return ['ok' => false, 'error' => 'Could not remove the old note file.'];
        }
    }

    $phase1 = load_json_file(artifact_path($dir, 'phase1.json'));
    if (!is_array($phase1)) {
        $phase1 = ['files' => []];
    }
    if (!isset($phase1['files']) || !is_array($phase1['files'])) {
        $phase1['files'] = [];
    }
    foreach (array_keys($removeSet) as $name) {
        unset($phase1['files'][$name]);
    }
    foreach ($outputs as $name => $placed) {
        $phase1['files'][$name] = ['lines' => $placed['lines']];
    }
    if (!save_artifact_json($dir, 'phase1.json', $phase1)) {
        return ['ok' => false, 'error' => 'Could not update artifacts/phase1.json.'];
    }

    $suggestions = phase1_remap_suggestions(
        load_phase1_suggestions($dir),
        phase1_move_index($moves)
    );
    if (!save_phase1_suggestions($dir, $suggestions)) {
        return ['ok' => false, 'error' => 'Could not update suggestions.'];
    }

    $written = [];
    foreach ($outputs as $name => $placed) {
        $written[$name] = [
            'lines' => $placed['lines'],
            'starts' => $placed['starts'],
            'deletes' => $placed['deletes'],
        ];
    }
    $regions = phase1_regions_after_file_edit(load_phase1_regions($dir), $removeSet, $written);
    if (!save_phase1_regions($dir, $regions)) {
        return ['ok' => false, 'error' => 'Could not update note boundaries.'];
    }

    $links = phase1_remap_links(load_phase1_links($dir), phase1_move_index($moves));
    if (!save_phase1_links($dir, $links)) {
        return ['ok' => false, 'error' => 'Could not update related notes.'];
    }

    return ['ok' => true, 'file' => $openFile];
}

/**
 * @param list<array{rows: list<array<string, mixed>>, preview?: string}> $groups
 * @return array{text: string, lines: list<array<string, mixed>>, starts: list<int>, deletes: list<int>, moves: list<array{fromFile: string, fromN: int, toFile: string, toN: int}>}
 */
function phase1_output_from_groups(array $groups, string $toFile): array
{
    $placed = phase1_place_groups($groups);
    $moves = [];
    foreach ($placed['map'] as $item) {
        $moves[] = [
            'fromFile' => $item['fromFile'],
            'fromN' => $item['fromN'],
            'toFile' => $toFile,
            'toN' => $item['toN'],
        ];
    }

    return [
        'text' => $placed['text'],
        'lines' => $placed['lines'],
        'starts' => $placed['starts'],
        'deletes' => $placed['deletes'],
        'moves' => $moves,
    ];
}

function phase1_suggestion_key_file(string $key): string
{
    if (preg_match('/^(.+):(\d+)(?:-(\d+))?$/u', $key, $m) !== 1) {
        return '';
    }

    return $m[1];
}

/**
 * @param list<string> $noteFiles
 * @return array{ok: true, file: string}|array{ok: false, error: string}
 */
function phase1_remove_note_file(string $dir, string $file, array $noteFiles): array
{
    $path = $dir . '/' . $file;
    if (is_file($path) && !unlink($path)) {
        return ['ok' => false, 'error' => 'Could not delete the note file.'];
    }

    $phase1 = load_json_file(artifact_path($dir, 'phase1.json'));
    if (!is_array($phase1)) {
        $phase1 = ['files' => []];
    }
    if (!isset($phase1['files']) || !is_array($phase1['files'])) {
        $phase1['files'] = [];
    }
    unset($phase1['files'][$file]);
    if (!save_artifact_json($dir, 'phase1.json', $phase1)) {
        return ['ok' => false, 'error' => 'Could not update artifacts/phase1.json.'];
    }

    $suggestions = load_phase1_suggestions($dir);
    foreach (['enrichments', 'lines', 'ideas'] as $bucket) {
        foreach ($suggestions[$bucket] as $key => $_text) {
            if (phase1_suggestion_key_file((string) $key) === $file) {
                unset($suggestions[$bucket][$key]);
            }
        }
    }
    if (!save_phase1_suggestions($dir, $suggestions)) {
        return ['ok' => false, 'error' => 'Could not update suggestions.'];
    }

    $regions = load_phase1_regions($dir);
    unset($regions[$file]);
    if (!save_phase1_regions($dir, $regions)) {
        return ['ok' => false, 'error' => 'Could not update note boundaries.'];
    }

    $links = load_phase1_links($dir);
    $connections = [];
    foreach ($links['connections'] ?? [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $parent = is_array($row['parent'] ?? null) ? $row['parent'] : null;
        if ($parent === null || (string) ($parent['file'] ?? '') === $file) {
            continue;
        }
        $related = [];
        foreach ($row['related'] ?? [] as $child) {
            if (!is_array($child) || (string) ($child['file'] ?? '') === $file) {
                continue;
            }
            $related[] = $child;
        }
        if ($related === []) {
            continue;
        }
        $row['related'] = $related;
        $connections[] = $row;
    }
    $merged = [];
    foreach ($links['merged'] ?? [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $survivor = is_array($row['survivor'] ?? null) ? $row['survivor'] : null;
        $part = is_array($row['part'] ?? null) ? $row['part'] : null;
        if ($survivor === null || $part === null) {
            continue;
        }
        if ((string) ($survivor['file'] ?? '') === $file || (string) ($part['file'] ?? '') === $file) {
            continue;
        }
        $merged[] = $row;
    }
    if (!save_phase1_links($dir, ['connections' => $connections, 'merged' => $merged])) {
        return ['ok' => false, 'error' => 'Could not update related notes.'];
    }

    $open = '';
    foreach ($noteFiles as $name) {
        if ($name !== $file) {
            $open = $name;
            break;
        }
    }

    return ['ok' => true, 'file' => $open];
}

/**
 * @return array{ok: true, file: string}|array{ok: false, error: string}
 */
function phase1_note_file_op(string $dir, array $payload): array
{
    $op = (string) ($payload['op'] ?? '');
    $noteFiles = list_note_files($dir);
    $known = [];
    foreach ($noteFiles as $name) {
        $known[$name] = true;
    }
    $file = basename(str_replace('\\', '/', (string) ($payload['file'] ?? '')));
    if ($file === '' || !isset($known[$file])) {
        return ['ok' => false, 'error' => 'Unknown note file.'];
    }
    $phase1 = load_json_file(artifact_path($dir, 'phase1.json'));
    $lines = phase1_file_lines($dir, $file, is_array($phase1) ? $phase1 : null);
    $regions = load_phase1_regions($dir);
    $overrides = $regions[$file] ?? ['splits' => [], 'joins' => [], 'deletes' => []];
    if ($op === 'delete') {
        return phase1_remove_note_file($dir, $file, $noteFiles);
    }

    $groups = phase1_region_groups($lines, $overrides, $file);
    if ($groups === []) {
        return ['ok' => false, 'error' => 'This file has no notes to move.'];
    }

    if ($op === 'split') {
        if (count($groups) < 2) {
            return ['ok' => false, 'error' => 'This file is already one note.'];
        }
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION)) === 'txt' ? '.txt' : '.md';
        $taken = [];
        foreach ($noteFiles as $name) {
            if ($name !== $file) {
                $taken[strtolower($name)] = true;
            }
        }
        $outputs = [];
        $moves = [];
        $open = '';
        foreach ($groups as $group) {
            $name = phase1_filename_from_preview((string) ($group['preview'] ?? ''), $ext, $taken);
            $built = phase1_output_from_groups([$group], $name);
            $outputs[$name] = $built;
            foreach ($built['moves'] as $move) {
                $moves[] = $move;
            }
            if ($open === '') {
                $open = $name;
            }
        }

        return phase1_commit_note_files($dir, $outputs, [$file], $moves, $open);
    }

    if ($op === 'rename') {
        $fallback = strtolower(pathinfo($file, PATHINFO_EXTENSION)) === 'txt' ? '.txt' : '.md';
        $clean = phase1_clean_note_filename((string) ($payload['name'] ?? ''), $fallback);
        if (!$clean['ok']) {
            return $clean;
        }
        $name = $clean['name'];
        if ($name === $file) {
            return ['ok' => true, 'file' => $file];
        }
        if (isset($known[$name])) {
            return ['ok' => false, 'error' => 'A file with that name already exists.'];
        }
        $built = phase1_output_from_groups($groups, $name);

        $result = phase1_commit_note_files($dir, [$name => $built], [$file], $built['moves'], $name);
        if (!empty($result['ok'])) {
            phase1_undo_journal_rename_file($dir, $file, $name);
        }

        return $result;
    }

    if ($op === 'merge') {
        $into = basename(str_replace('\\', '/', (string) ($payload['into'] ?? '')));
        $from = $file;
        if ($into === '' || !isset($known[$into])) {
            return ['ok' => false, 'error' => 'Unknown file to merge into.'];
        }
        if ($into === $from) {
            return ['ok' => false, 'error' => 'Choose a different file to merge into.'];
        }
        $intoLines = phase1_file_lines($dir, $into, is_array($phase1) ? $phase1 : null);
        $intoGroups = phase1_region_groups($intoLines, $regions[$into] ?? ['splits' => [], 'joins' => [], 'deletes' => []], $into);
        $combined = array_merge($intoGroups, $groups);
        $built = phase1_output_from_groups($combined, $into);

        return phase1_commit_note_files($dir, [$into => $built], [$from], $built['moves'], $into);
    }

    if ($op === 'extract' || $op === 'move') {
        $start = (int) ($payload['start'] ?? 0);
        $picked = null;
        $rest = [];
        foreach ($groups as $group) {
            $builtOne = phase1_output_from_groups([$group], $file);
            $groupStart = $builtOne['starts'][0] ?? 0;
            $originalStart = 0;
            foreach ($group['rows'] as $row) {
                if (empty($row['_deleted'])) {
                    $text = trim((string) ($row['text'] ?? ''));
                    if ($text !== '' && !phase1_is_separator((string) ($row['text'] ?? ''))) {
                        $originalStart = (int) ($row['_fromN'] ?? 0);
                        break;
                    }
                }
            }
            if ($picked === null && $originalStart === $start) {
                $picked = $group;
                continue;
            }
            $rest[] = $group;
        }
        if ($picked === null) {
            return ['ok' => false, 'error' => 'That note is not in this file anymore. Refresh and try again.'];
        }
        if ($op === 'extract') {
            if (count($groups) < 2) {
                return ['ok' => false, 'error' => 'This file is already one note.'];
            }
            $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION)) === 'txt' ? '.txt' : '.md';
            $taken = [];
            foreach ($noteFiles as $name) {
                $taken[strtolower($name)] = true;
            }
            $name = phase1_filename_from_preview((string) ($picked['preview'] ?? ''), $ext, $taken);
            $builtNew = phase1_output_from_groups([$picked], $name);
            $outputs = [$name => $builtNew];
            $moves = $builtNew['moves'];
            $remove = [];
            if ($rest === []) {
                $remove[] = $file;
            } else {
                $builtRest = phase1_output_from_groups($rest, $file);
                $outputs[$file] = $builtRest;
                foreach ($builtRest['moves'] as $move) {
                    $moves[] = $move;
                }
            }

            return phase1_commit_note_files($dir, $outputs, $remove, $moves, $name);
        }
        $to = basename(str_replace('\\', '/', (string) ($payload['to'] ?? '')));
        if ($to === '' || !isset($known[$to])) {
            return ['ok' => false, 'error' => 'Unknown file to move into.'];
        }
        if ($to === $file) {
            return ['ok' => false, 'error' => 'That note is already in this file.'];
        }
        $toLines = phase1_file_lines($dir, $to, is_array($phase1) ? $phase1 : null);
        $toGroups = phase1_region_groups($toLines, $regions[$to] ?? ['splits' => [], 'joins' => [], 'deletes' => []], $to);
        $toGroups[] = $picked;
        $builtTo = phase1_output_from_groups($toGroups, $to);
        $outputs = [$to => $builtTo];
        $moves = $builtTo['moves'];
        $remove = [];
        $open = $to;
        if ($rest === []) {
            $remove[] = $file;
        } else {
            $builtRest = phase1_output_from_groups($rest, $file);
            $outputs[$file] = $builtRest;
            foreach ($builtRest['moves'] as $move) {
                $moves[] = $move;
            }
        }

        return phase1_commit_note_files($dir, $outputs, $remove, $moves, $open);
    }

    if ($op === 'reorder') {
        $starts = $payload['starts'] ?? [];
        if (!is_array($starts)) {
            return ['ok' => false, 'error' => 'Expected the new note order.'];
        }
        $byStart = [];
        foreach ($groups as $group) {
            $originalStart = 0;
            foreach ($group['rows'] as $row) {
                if (!empty($row['_deleted'])) {
                    continue;
                }
                $text = trim((string) ($row['text'] ?? ''));
                if ($text !== '' && !phase1_is_separator((string) ($row['text'] ?? ''))) {
                    $originalStart = (int) ($row['_fromN'] ?? 0);
                    break;
                }
            }
            if ($originalStart > 0) {
                $byStart[$originalStart] = $group;
            }
        }
        $ordered = [];
        $seen = [];
        foreach ($starts as $n) {
            $n = (int) $n;
            if (!isset($byStart[$n]) || isset($seen[$n])) {
                return ['ok' => false, 'error' => 'The note order does not match this file. Refresh and try again.'];
            }
            $seen[$n] = true;
            $ordered[] = $byStart[$n];
        }
        if (count($ordered) !== count($byStart)) {
            return ['ok' => false, 'error' => 'Include every note when rearranging.'];
        }
        $built = phase1_output_from_groups($ordered, $file);

        return phase1_commit_note_files($dir, [$file => $built], [], $built['moves'], $file);
    }

    return ['ok' => false, 'error' => 'Unknown file edit.'];
}

function phase1_undo_journal_path(string $dir): string
{
    return artifact_path($dir, 'undo-journal.json');
}

/**
 * Keep suggestion maps as JSON objects. An empty PHP array encodes as [].
 *
 * @param mixed $value
 * @return array<string, mixed>|stdClass
 */
function phase1_undo_journal_map($value)
{
    if (!is_array($value) || $value === [] || array_is_list($value)) {
        return new stdClass();
    }

    return $value;
}

/**
 * @param mixed $item
 * @return array{id: string, label: string, at: int, file: string, snap: array<string, mixed>}|null
 */
function phase1_undo_journal_item($item): ?array
{
    if (!is_array($item)) {
        return null;
    }
    $id = substr(trim((string) ($item['id'] ?? '')), 0, 40);
    $label = trim((string) ($item['label'] ?? ''));
    if ($id === '' || $label === '') {
        return null;
    }
    $file = basename(str_replace('\\', '/', (string) ($item['file'] ?? '')));
    if ($file === '' || $file === '.' || $file === '..') {
        return null;
    }
    $snap = $item['snap'] ?? null;
    if (!is_array($snap)) {
        return null;
    }
    $suggestions = is_array($snap['suggestions'] ?? null) ? $snap['suggestions'] : [];
    $links = is_array($snap['links'] ?? null) ? $snap['links'] : [];

    return [
        'id' => $id,
        'label' => substr($label, 0, 160),
        'at' => (int) ($item['at'] ?? 0),
        'file' => $file,
        'snap' => [
            'suggestions' => [
                'shorthands' => phase1_undo_journal_map($suggestions['shorthands'] ?? null),
                'enrichments' => phase1_undo_journal_map($suggestions['enrichments'] ?? null),
                'ideas' => phase1_undo_journal_map($suggestions['ideas'] ?? null),
                'lines' => phase1_undo_journal_map($suggestions['lines'] ?? null),
            ],
            'regions' => is_array($snap['regions'] ?? null) ? array_values($snap['regions']) : [],
            'deleted' => is_array($snap['deleted'] ?? null) ? array_values($snap['deleted']) : [],
            'links' => [
                'connections' => is_array($links['connections'] ?? null) ? array_values($links['connections']) : [],
                'merged' => is_array($links['merged'] ?? null) ? array_values($links['merged']) : [],
            ],
        ],
    ];
}

/**
 * @param list<array<string, mixed>> $items
 * @return list<array<string, mixed>>
 */
function phase1_undo_journal_trim(array $items): array
{
    usort($items, static function (array $a, array $b): int {
        $at = ((int) ($a['at'] ?? 0)) <=> ((int) ($b['at'] ?? 0));
        if ($at !== 0) {
            return $at;
        }

        return strcmp((string) ($a['id'] ?? ''), (string) ($b['id'] ?? ''));
    });
    if (count($items) > 100) {
        $items = array_slice($items, -100);
    }

    return array_values($items);
}

/**
 * @return list<array<string, mixed>>
 */
function phase1_undo_journal_load(string $dir): array
{
    $data = load_json_file(phase1_undo_journal_path($dir));
    $items = [];
    if (is_array($data) && isset($data['items']) && is_array($data['items'])) {
        foreach ($data['items'] as $item) {
            $norm = phase1_undo_journal_item($item);
            if ($norm !== null) {
                $items[] = $norm;
            }
        }
    }

    return phase1_undo_journal_trim($items);
}

/**
 * @param list<array<string, mixed>> $items
 */
function phase1_undo_journal_save(string $dir, array $items): bool
{
    $path = phase1_undo_journal_path($dir);
    if ($items === []) {
        if (is_file($path)) {
            return unlink($path);
        }

        return true;
    }
    $json = json_encode(['items' => array_values($items)], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return false;
    }
    while (strlen($json) > 1500000 && count($items) > 1) {
        array_shift($items);
        $json = json_encode(['items' => array_values($items)], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($json === false) {
            return false;
        }
    }

    if (!ensure_artifacts_dir($dir)) {
        return false;
    }

    return file_put_contents($path, $json . "\n") !== false;
}

/**
 * @param list<mixed> $incoming
 * @return list<array<string, mixed>>
 */
function phase1_undo_journal_merge(string $dir, array $incoming): array
{
    $byId = [];
    foreach (phase1_undo_journal_load($dir) as $item) {
        $byId[$item['id']] = $item;
    }
    foreach ($incoming as $item) {
        $norm = phase1_undo_journal_item($item);
        if ($norm === null) {
            continue;
        }
        $byId[$norm['id']] = $norm;
    }
    $items = phase1_undo_journal_trim(array_values($byId));
    phase1_undo_journal_save($dir, $items);

    return phase1_undo_journal_load($dir);
}

function phase1_undo_journal_rename_file(string $dir, string $from, string $to): void
{
    $from = basename(str_replace('\\', '/', $from));
    $to = basename(str_replace('\\', '/', $to));
    if ($from === '' || $to === '' || $from === $to) {
        return;
    }
    $items = phase1_undo_journal_load($dir);
    $changed = false;
    foreach ($items as $i => $item) {
        if ((string) ($item['file'] ?? '') === $from) {
            $items[$i]['file'] = $to;
            $changed = true;
        }
    }
    if ($changed) {
        phase1_undo_journal_save($dir, $items);
    }
}
