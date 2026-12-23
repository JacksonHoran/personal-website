import { valueText, type Change } from '@/content/changes';

/** What is different between two versions, field by field. */
export function ChangeList({ changes }: { changes: Change[] }) {
  return (
    <ul className="changes">
      {changes.map(({ path, label, from, to }) => (
        <li key={path}>
          <b>{label}</b>
          <del>{valueText(from)}</del>
          <ins>{valueText(to)}</ins>
        </li>
      ))}
    </ul>
  );
}
