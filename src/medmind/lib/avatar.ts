import { supabase } from './supabase';
/** Resolves a stored avatar path ("userId/avatar.jpg?v=123") to its public URL. */
export function avatarSrc(path?: string | null): string | null {
  if (!path || !supabase) return null;
  const [file, v] = path.split('?v=');
  return supabase.storage.from('avatars').getPublicUrl(file).data.publicUrl + (v ? `?v=${v}` : '');
}
