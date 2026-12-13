import { supabase } from '../lib/supabase'
import type { Warga, MeterReading, MeterReadingWithWarga } from '../types'
import { PHOTO_BUCKET } from '../lib/photo'

/** Supabase returns at most 1000 rows per request; page through larger tables. */
const PAGE_SIZE = 1000

export const wargaApi = {
  getAll: async () => {
    const { data, error } = await supabase.from('warga').select('*').order('blok')
    if (error) throw error
    return data as Warga[]
  },
  create: async (warga: Omit<Warga, 'id'>) => {
    const { data, error } = await supabase.from('warga').insert(warga).select().single()
    if (error) throw error
    return data as Warga
  },
  createMany: async (wargas: Omit<Warga, 'id'>[]) => {
    const { data, error } = await supabase.from('warga').insert(wargas).select()
    if (error) throw error
    return data as Warga[]
  },
  update: async (id: string, warga: Partial<Warga>) => {
    const { data, error } = await supabase.from('warga').update(warga).eq('id', id).select().single()
    if (error) throw error
    return data as Warga
  },
  delete: async (id: string) => {
    const { error } = await supabase.from('warga').delete().eq('id', id)
    if (error) throw error
  },
}

export const readingApi = {
  getAll: async () => {
    const all: MeterReadingWithWarga[] = []
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from('meter_readings')
        .select('*, warga(*)')
        .order('tahun', { ascending: true })
        .order('bulan', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1)
      if (error) throw error
      all.push(...(data as MeterReadingWithWarga[]))
      if (data.length < PAGE_SIZE) break
    }
    return all
  },
  getByWarga: async (wargaId: string) => {
    const { data, error } = await supabase
      .from('meter_readings')
      .select('*')
      .eq('warga_id', wargaId)
      .order('tahun', { ascending: true })
      .order('bulan', { ascending: true })
    if (error) throw error
    return data as MeterReading[]
  },
  /** Current server value for one warga and period (used to detect sync conflicts). */
  getOne: async (wargaId: string, bulan: number, tahun: number) => {
    const { data, error } = await supabase
      .from('meter_readings')
      .select('*')
      .eq('warga_id', wargaId)
      .eq('bulan', bulan)
      .eq('tahun', tahun)
      .maybeSingle()
    if (error) throw error
    return data as MeterReading | null
  },
  /** Mark a flagged reading as checked (or clear the mark with null). */
  setChecked: async (id: string, check: { dicek_oleh: string; catatan_cek: string | null } | null) => {
    const patch = check
      ? { dicek_at: new Date().toISOString(), dicek_oleh: check.dicek_oleh, catatan_cek: check.catatan_cek }
      : { dicek_at: null, dicek_oleh: null, catatan_cek: null }
    const { data, error } = await supabase.from('meter_readings').update(patch).eq('id', id).select().single()
    if (error) throw error
    return data as MeterReading
  },
  /** `foto_path` is only sent when a new photo was attached, so an existing photo is kept otherwise. */
  upsert: async (reading: Omit<MeterReading, 'id'>) => {
    const { data, error } = await supabase
      .from('meter_readings')
      .upsert(reading, { onConflict: 'warga_id, bulan, tahun' })
      .select()
      .single()
    if (error) throw error
    return data as MeterReading
  },
}

export const photoApi = {
  upload: async (path: string, blob: Blob) => {
    const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: true })
    if (error) throw error
    return path
  },
  signedUrl: async (path: string) => {
    const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 60 * 60)
    if (error) throw error
    return data.signedUrl
  },
  remove: async (path: string) => {
    const { error } = await supabase.storage.from(PHOTO_BUCKET).remove([path])
    if (error) throw error
  },
}

export interface AppSetting {
  key: string
  value: unknown
  updated_at?: string
  updated_by?: string | null
}

export const settingsApi = {
  getAll: async () => {
    const { data, error } = await supabase.from('app_settings').select('*')
    if (error) throw error
    return data as AppSetting[]
  },
  set: async (key: string, value: unknown, updatedBy: string | null) => {
    const { data, error } = await supabase
      .from('app_settings')
      .upsert({ key, value, updated_at: new Date().toISOString(), updated_by: updatedBy }, { onConflict: 'key' })
      .select()
      .single()
    if (error) throw error
    return data as AppSetting
  },
}
