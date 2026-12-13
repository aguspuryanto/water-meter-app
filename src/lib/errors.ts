const messageOf = (e: unknown): string => {
  if (!e) return ''
  if (typeof e === 'string') return e
  if (typeof e === 'object' && 'message' in e && typeof e.message === 'string') return e.message
  return String(e)
}

/** True when the request never got a usable answer from the server. */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout/i.test(messageOf(e))
}

const TRANSLATIONS: [RegExp, string][] = [
  [/invalid login credentials/i, 'Email atau kata sandi salah.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi.'],
  [/violates foreign key constraint/i, 'Data ini masih dipakai oleh riwayat meteran sehingga tidak dapat dihapus.'],
  [/duplicate key value/i, 'Data dengan nilai yang sama sudah ada.'],
  [/row-level security|permission denied/i, 'Anda tidak memiliki izin untuk melakukan tindakan ini.'],
  [/jwt expired/i, 'Sesi berakhir. Silakan login ulang.'],
]

export function errorMessage(e: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (isNetworkError(e)) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'
  const msg = messageOf(e)
  for (const [re, text] of TRANSLATIONS) if (re.test(msg)) return text
  return msg || fallback
}
