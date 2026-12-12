import {
  Battery,
  Camera,
  Car,
  Gamepad2,
  Glasses,
  Headphones,
  Home,
  Keyboard,
  Laptop,
  Mouse,
  Package,
  Plug,
  Smartphone,
  Watch,
  type LucideIcon,
} from 'lucide-react'

/** Resolves the `icon` key stored on categories / products. */
export const iconMap: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  laptop: Laptop,
  headphones: Headphones,
  plug: Plug,
  watch: Watch,
  home: Home,
  gamepad: Gamepad2,
  car: Car,
  battery: Battery,
  keyboard: Keyboard,
  mouse: Mouse,
  camera: Camera,
  package: Package,
  sunglasses: Glasses,
}

export function resolveIcon(key: string): LucideIcon {
  return iconMap[key] ?? Smartphone
}
