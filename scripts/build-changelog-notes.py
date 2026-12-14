#!/usr/bin/env python3
"""Write the release notes for the commits between two revisions.

The subject of a conventional commit is the line that ends up in the
changelog, so the notes cannot drift from what actually shipped. A subject
that does not follow the pattern is still recorded, under "Other changes" —
it is never dropped.

Usage: build-changelog-notes.py <from-revision> <to-revision>
"""

import re
import subprocess
import sys

SECTIONS = [
    ('feat', 'Added'),
    ('fix', 'Fixed'),
    ('perf', 'Performance'),
    ('refactor', 'Changed'),
    ('style', 'Styling'),
    ('docs', 'Documentation'),
    ('test', 'Tests'),
    ('build', 'Build'),
    ('ci', 'Continuous integration'),
    ('chore', 'Housekeeping'),
]

SUBJECT = re.compile(
    r'^(feat|fix|perf|refactor|style|docs|test|build|ci|chore)'
    r'(?:\(([^)]+)\))?(!)?:\s*(.+)$'
)


def main() -> int:
    if len(sys.argv) < 3:
        print('usage: build-changelog-notes.py <from> <to>', file=sys.stderr)
        return 2

    from_commit, to_commit = sys.argv[1], sys.argv[2]
    # A squash commit is a merge commit with one message for the whole
    # branch. Leaving merges out would lose exactly the commits the
    # release is made of, so they are kept and the ones that carry no
    # list of their own are skipped below.
    raw = subprocess.run(
        ['git', 'log', '--pretty=format:%H%x1f%s%x1f%b%x1e',
         f'{from_commit}..{to_commit}'],
        capture_output=True,
        text=True,
        check=True,
    ).stdout

    grouped = {kind: [] for kind, _ in SECTIONS}
    other = []

    for record in raw.split('\x1e'):
        record = record.strip('\n')
        if not record:
            continue
        parts = record.split('\x1f')
        if len(parts) < 2:
            continue
        subject = parts[1].strip()
        body = parts[2].strip() if len(parts) > 2 else ''

        # A squash commit carries the list of what went in as its body.
        # Each of those is a change of its own and is read the same way.
        entries = []
        if body:
            for line in body.split('\n'):
                line = line.strip()
                if line.startswith('- '):
                    entries.append(line[2:].strip())

        if not entries:
            entries = [subject]

        for entry in entries:
            match = SUBJECT.match(entry)
            if match:
                kind, scope, breaking, summary = match.groups()
                line = f'- {summary}'
                if scope:
                    line += f' _({scope})_'
                if breaking:
                    line += ' **breaking**'
                grouped[kind].append(line)
            else:
                other.append(f'- {entry}')

    print('### Changes')
    print()
    for kind, title in SECTIONS:
        entries = grouped.get(kind) or []
        if not entries:
            continue
        print(f'#### {title}')
        print()
        for line in entries:
            print(line)
        print()

    if other:
        print('#### Other changes')
        print()
        for line in other:
            print(line)
        print()

    return 0


if __name__ == '__main__':
    sys.exit(main())
