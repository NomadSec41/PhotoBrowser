import raw from './photos.json'
import type { GalleryData } from '../types'

export const gallery = raw as GalleryData
export const photos = gallery.photos
export const collections = gallery.collections
export const COLLECTION_ALL = 'All Frames'
