import { supabase } from './supabase';
// Full address of the app including any sub-path (for example /StudyCraft/ on GitHub Pages).
const home = () => window.location.origin + (import.meta.env.BASE_URL || '/');
export const RESET_FLAG = 'medmind.resetPending';
const need = () => { if (!supabase) throw new Error('Supabase is not configured.'); return supabase; };
export const signInGuest = async () => { const { error } = await need().auth.signInAnonymously(); if (error) throw error; };
export const signIn = async (email: string, password: string) => {
  const { error } = await need().auth.signInWithPassword({ email, password }); if (error) throw error; };
export const signUp = async (email: string, password: string, displayName: string) => {
  const { error } = await need().auth.signUp({ email, password, options: { data: { display_name: displayName }, emailRedirectTo: home() } });
  if (error) throw error; };
export const resetPassword = async (email: string) => {
  const { error } = await need().auth.resetPasswordForEmail(email, { redirectTo: home() }); if (error) throw error;
  try { localStorage.setItem(RESET_FLAG, String(Date.now())); } catch { /* optional */ } };
export const setNewPassword = async (password: string) => {
  const { error } = await need().auth.updateUser({ password }); if (error) throw error;
  try { localStorage.removeItem(RESET_FLAG); } catch { /* optional */ } };
// Links an anonymous session to a permanent account and keeps the same user id.
export const upgradeGuest = async (email: string, password: string) => {
  const { error } = await need().auth.updateUser({ email, password }); if (error) throw error; };
export const signOut = async () => { await supabase?.auth.signOut(); };
export const signInGoogle = async () => {
  const { error } = await need().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: home() } }); if (error) throw error; };
// Permanently deletes the signed-in account and everything linked to it.
export const deleteAccount = async () => {
  const s = need();
  try { const { data: u } = await s.auth.getUser(); if (u.user) await s.storage.from('avatars').remove([`${u.user.id}/avatar.jpg`]); } catch { /* photo cleanup is best effort */ }
  const { error } = await s.rpc('delete_my_account'); if (error) throw error;
  await s.auth.signOut({ scope: 'local' });
};
