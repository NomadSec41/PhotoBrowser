export interface Photo {
  id: string
  seedId: string
  title: string
  author: string
  source: string
  src: string
  thumb: string
  width: number
  height: number
  color: string
  palette: string[]
  collection: string
}

export interface CollectionInfo {
  name: string
  count: number
}

export interface GalleryData {
  photos: Photo[]
  collections: CollectionInfo[]
  generatedAt?: string
}

export interface FocusOrigin {
  position: [number, number, number]
  rotation: [number, number, number]
  scale: number
}

export interface FocusState {
  photo: Photo
  photoIndex: number
  cellIndex: number
  origin: FocusOrigin
  closing: boolean
}
