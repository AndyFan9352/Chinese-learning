export default function LevelBadge({ hsk }: { hsk: number }) {
  return <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">HSK {hsk}</span>
}
