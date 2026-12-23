import { readFileSync } from 'node:fs';
import { FakeGitHub } from './fake-github.ts';

const port = Number(process.argv[2]);
const address = await new FakeGitHub(readFileSync('content/site.json', 'utf8')).listen(port);
console.log(`Stand-in for GitHub at ${address}`);
