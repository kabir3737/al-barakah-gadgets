/** Saved delivery addresses, kept per customer (localStorage until the Supabase table lands). */
export interface SavedAddress {
  id: string
  label: string // e.g. Home, Office
  name: string
  phone: string
  division: string
  district: string
  area: string
  address: string
  isDefault: boolean
}

const keyFor = (userId: string) => `abg-addresses-${userId}`

function read(key: string): SavedAddress[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as SavedAddress[]) : []
  } catch {
    return []
  }
}

function write(key: string, list: SavedAddress[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

export function listAddresses(userId: string): SavedAddress[] {
  return read(keyFor(userId))
}

export function saveAddress(userId: string, address: SavedAddress): SavedAddress[] {
  const key = keyFor(userId)
  let list = read(key)
  if (address.isDefault) list = list.map((a) => ({ ...a, isDefault: false }))
  const i = list.findIndex((a) => a.id === address.id)
  if (i >= 0) list[i] = address
  else list.push(address)
  // First address becomes the default automatically.
  if (list.length === 1) list[0] = { ...list[0], isDefault: true }
  write(key, list)
  return list
}

export function deleteAddress(userId: string, id: string): SavedAddress[] {
  const key = keyFor(userId)
  let list = read(key).filter((a) => a.id !== id)
  if (list.length > 0 && !list.some((a) => a.isDefault)) list[0] = { ...list[0], isDefault: true }
  write(key, list)
  return list
}

export function setDefaultAddress(userId: string, id: string): SavedAddress[] {
  const key = keyFor(userId)
  const list = read(key).map((a) => ({ ...a, isDefault: a.id === id }))
  write(key, list)
  return list
}

export function newAddressId(): string {
  return `addr-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`
}
