/**
 * The version of the place, visit and want forms (#240 cutover). Every page built by this release sends it with
 * its add/edit/visit/reopen/want calls. A page opened before the cutover sends nothing (or carries a priority the
 * product no longer has), so the server refuses it with a refresh instruction instead of applying a stale intent.
 * Raise it whenever an old open form must not be able to write any more.
 */
export const WRITE_PROTOCOL = 2;
