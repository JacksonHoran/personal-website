import { Group, TextField } from '../fields';

export function Profile() {
  return (
    <>
      <Group title="On the opening screen">
        <TextField path="person.name" />
        <TextField path="person.tagline" long />
      </Group>
      <Group title="Contact" note="These appear in the header and at the top of the résumé.">
        <TextField path="person.email" type="email" />
        <TextField path="person.linkedin" type="url" />
        <TextField path="person.github" type="url" optional />
        <TextField path="person.location" optional hint="A town is enough. Leave out your street address." />
      </Group>
    </>
  );
}
