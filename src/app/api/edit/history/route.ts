import { editorRoute } from '@/server/editor-route';

export const GET = editorRoute((store) => store.history());
