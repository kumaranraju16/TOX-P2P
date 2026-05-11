/**
 * Formats a size in bytes to a human readable string.
 */
export const formatBytes = (bytes, decimals = 2) => {
  if (!+bytes) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
};

/**
 * Formats a size in MB (used by limits) to a human readable string.
 */
export const formatMB = (mb, decimals = 2) => {
  if (!+mb) return '0 MB';
  return formatBytes(mb * 1024 * 1024, decimals);
};
