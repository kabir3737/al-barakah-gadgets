/**
 * Supabase Storage helpers (Steps 7–8).
 *
 * Product photos go to the `product-images` Storage bucket (public
 * read, admin-only write — see migrations 001 + 002). All other
 * backend writes now live in src/lib/supabaseDb.ts and throw on
 * failure instead of mirroring best-effort.
 */
import { supabase } from '../supabase'

/** Uploads a product photo to the `product-images` Storage bucket. Returns the public URL, or null. */
export async function uploadProductImage(file: File): Promise<string | null> {
  if (!supabase) return null
  const ext = file.name.split('.').pop() ?? 'jpg'
  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from('product-images').upload(path, file, { upsert: false })
  if (error) {
    console.warn('[admin] product image upload failed:', error.message)
    return null
  }
  const { data } = supabase.storage.from('product-images').getPublicUrl(path)
  return data.publicUrl
}
