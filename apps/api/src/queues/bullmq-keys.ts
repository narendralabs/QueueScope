function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function bullmqIdKeyPattern(prefix: string) {
  return `${prefix}:*:id`;
}

export function extractQueueNameFromIdKey(key: string, prefix: string) {
  const match = key.match(new RegExp(`^${escapeRegExp(prefix)}:(.+):id$`));
  return match?.[1];
}
