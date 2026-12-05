import type { FileEntry } from '../types'

export type FileSort = 'name' | 'date' | 'size' | 'type'
export function fileType(entry: FileEntry) {
  return entry.isSymlink
    ? '链接'
    : entry.isDirectory
      ? '文件夹'
      : entry.name.split('.').length > 1
        ? entry.name.split('.').pop()!
        : '文件'
}
export function compareFiles(sort: FileSort, direction: 'asc' | 'desc') {
  const sign = direction === 'asc' ? 1 : -1
  const name = (a: FileEntry, b: FileEntry) =>
    a.name.localeCompare(b.name, 'zh-CN', { numeric: true }) || a.path.localeCompare(b.path)
  return (a: FileEntry, b: FileEntry) => {
    const value =
      sort === 'date'
        ? a.modified - b.modified
        : sort === 'size'
          ? a.size - b.size
          : sort === 'type'
            ? fileType(a).localeCompare(fileType(b), 'zh-CN')
            : name(a, b)
    return Number(b.isDirectory) - Number(a.isDirectory) || sign * (value || name(a, b))
  }
}
