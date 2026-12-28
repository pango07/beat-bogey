import { blank } from '../blank';

export const dynamic = 'force-static';

/** Empty on purpose. lib/ui/carry.ts opens this out of sight, because the cookies it reads belong to this page and no other. */
export const GET = () => blank();
