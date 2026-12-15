const numericCollator = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'base',
});

function rawTieBreak(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function naturalCompare(left, right) {
  const a = String(left).normalize('NFC');
  const b = String(right).normalize('NFC');
  return numericCollator.compare(a, b) || rawTieBreak(a, b);
}

function describePath(input, index) {
  const source = typeof input === 'string'
    ? { path: input, value: input }
    : { ...input, path: input.relativePath || input.webkitRelativePath || input.path || input.name || '' };
  const originalPath = String(source.path);
  const normalizedPath = originalPath.replaceAll('\\', '/').normalize('NFC');
  const slash = normalizedPath.lastIndexOf('/');
  const directory = slash >= 0 ? normalizedPath.slice(0, slash) : '';
  const normalizedName = slash >= 0 ? normalizedPath.slice(slash + 1) : normalizedPath;
  const originalName = typeof input === 'object' && input !== null && typeof input.name === 'string'
    ? input.name
    : originalPath.replaceAll('\\', '/').split('/').at(-1);
  const name = originalName;
  const normalizedExtensionMatch = /\.[^.]+$/u.exec(normalizedName);
  const extension = normalizedExtensionMatch ? normalizedExtensionMatch[0].toLocaleLowerCase('en') : '';
  const stem = normalizedExtensionMatch ? normalizedName.slice(0, -normalizedExtensionMatch[0].length) : normalizedName;
  const tokens = [...stem.matchAll(/\d+/gu)].map(match => ({
    raw: match[0],
    start: match.index,
    end: match.index + match[0].length,
    value: BigInt(match[0]),
  }));
  return {
    index,
    input,
    path: originalPath,
    directory,
    directoryKnown: slash >= 0,
    name,
    extension,
    stem,
    tokens,
  };
}

function findGaps(sortedValues) {
  const gaps = [];
  for (let i = 1; i < sortedValues.length; i++) {
    const previous = sortedValues[i - 1];
    const current = sortedValues[i];
    if (current - previous > 1n) {
      gaps.push({ from: (previous + 1n).toString(), to: (current - 1n).toString() });
    }
  }
  return gaps;
}

function compareBigInt(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Proposes image sequences from file paths. It never silently chooses one
 * interpretation when a file belongs to multiple plausible sequences.
 *
 * Input items may be strings or objects carrying path/name/relativePath and
 * any additional caller-owned metadata (for example a File reference).
 */
export function analyzeSequenceNames(inputs) {
  if (!Array.isArray(inputs)) throw new TypeError('inputs must be an array');

  const files = inputs.map(describePath);
  const buckets = new Map();

  for (const file of files) {
    for (let tokenIndex = 0; tokenIndex < file.tokens.length; tokenIndex++) {
      const token = file.tokens[tokenIndex];
      const prefix = file.stem.slice(0, token.start);
      const suffix = file.stem.slice(token.end);
      // Directory and extension are deliberately part of the key. Similar
      // basenames in separate folders are separate material until selected.
      const key = JSON.stringify([file.directoryKnown, file.directory, file.extension, prefix, suffix]);
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { key, directory: file.directory, directoryKnown: file.directoryKnown, extension: file.extension, prefix, suffix, members: [] };
        buckets.set(key, bucket);
      }
      bucket.members.push({ file, token, tokenIndex });
    }
  }

  const candidates = [];
  for (const bucket of buckets.values()) {
    const distinct = new Map();
    for (const member of bucket.members) {
      const key = member.token.value.toString();
      const list = distinct.get(key) || [];
      list.push(member);
      distinct.set(key, list);
    }
    // Repeated numbers alone are not a sequence; keep them visible as
    // unmatched input rather than inventing a frame order.
    if (distinct.size < 2) continue;

    const sortedValues = [...distinct.keys()].map(BigInt).sort(compareBigInt);
    const members = [...bucket.members].sort((a, b) =>
      compareBigInt(a.token.value, b.token.value)
      || naturalCompare(a.file.path, b.file.path)
      || a.file.index - b.file.index,
    );
    const duplicateIndices = [...distinct.entries()]
      .filter(([, list]) => list.length > 1)
      .map(([value]) => value);
    const widths = [...new Set(bucket.members.map(member => member.token.raw.length))].sort((a, b) => a - b);
    const id = bucket.key;

    candidates.push({
      id,
      directory: bucket.directory,
      directoryKnown: bucket.directoryKnown,
      extension: bucket.extension,
      pattern: bucket.prefix + '{frame}' + bucket.suffix + bucket.extension,
      frameTokenPosition: bucket.members[0].tokenIndex,
      files: members.map(member => ({
        sourceIndex: member.file.index,
        input: member.file.input,
        path: member.file.path,
        name: member.file.name,
        frameNumber: member.token.value.toString(),
        originalNumber: member.token.raw,
      })),
      frameCount: members.length,
      distinctFrameCount: distinct.size,
      duplicateIndices,
      gaps: findGaps(sortedValues),
      inconsistentPadding: widths.length > 1,
      widths,
      firstIndex: sortedValues[0].toString(),
      lastIndex: sortedValues.at(-1).toString(),
      _sourceIndexes: [...new Set(members.map(member => member.file.index))],
    });
  }

  candidates.sort((a, b) =>
    b.distinctFrameCount - a.distinctFrameCount
    || b.frameCount - a.frameCount
    || naturalCompare(a.pattern, b.pattern),
  );

  const memberships = new Map();
  for (const candidate of candidates) {
    for (const index of candidate._sourceIndexes) {
      const list = memberships.get(index) || [];
      list.push(candidate.id);
      memberships.set(index, list);
    }
  }

  const publicCandidates = candidates.map(candidate => {
    const ambiguousPaths = candidate._sourceIndexes
      .filter(index => (memberships.get(index)?.length || 0) > 1)
      .map(index => files[index].path);
    const requiresReview = candidate.duplicateIndices.length > 0
      || candidate.gaps.length > 0
      || candidate.inconsistentPadding
      || ambiguousPaths.length > 0
      || candidate.distinctFrameCount < 3
      || !candidate.directoryKnown;
    const { _sourceIndexes, ...result } = candidate;
    return {
      ...result,
      ambiguousPaths: [...new Set(ambiguousPaths)],
      requiresReview,
    };
  });

  const matchedIndexes = new Set(candidates.flatMap(candidate => candidate._sourceIndexes));
  return {
    files: files.map(file => ({ sourceIndex: file.index, path: file.path, name: file.name, hasNumber: file.tokens.length > 0, directoryKnown: file.directoryKnown })),
    candidates: publicCandidates,
    unmatched: files.filter(file => !matchedIndexes.has(file.index)).map(file => ({ sourceIndex: file.index, path: file.path, input: file.input })),
    ambiguous: files
      .filter(file => (memberships.get(file.index)?.length || 0) > 1)
      .map(file => ({ sourceIndex: file.index, path: file.path, candidateCount: memberships.get(file.index).length })),
  };
}


/**
 * Return an explicit, JSON-safe sequence analysis document.
 *
 * analyzeSequenceNames() intentionally preserves caller-owned input references
 * for live UI use (for example File objects). This projection keeps only
 * serializable path metadata and stable positions within the supplied input
 * array. It does not claim that the source bytes are stored or recoverable.
 */
export function createSequenceManifest(inputs) {
  const analysis = analyzeSequenceNames(inputs);
  return {
    schema: 'jaskinia.sequence-analysis',
    version: 1,
    files: analysis.files,
    candidates: analysis.candidates.map(candidate => {
      const { files: frames, ...metadata } = candidate;
      return {
        ...metadata,
        files: frames.map(({ input, ...frame }) => frame),
      };
    }),
    unmatched: analysis.unmatched.map(({ input, ...file }) => file),
    ambiguous: analysis.ambiguous,
  };
}
