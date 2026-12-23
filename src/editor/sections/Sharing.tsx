import { Group, ShareImageField, TextField } from '../fields';

export function Sharing() {
  return (
    <>
      <Group title="Search results and link previews">
        <TextField
          path="seo.title"
          label="Page title"
          hint="Shown in the browser tab. Up to 70 characters."
        />
        <TextField path="seo.description" label="Description" long hint="Up to 200 characters." />
      </Group>
      <Group title="Picture for shared links">
        <ShareImageField path="seo.shareImage" />
      </Group>
    </>
  );
}
