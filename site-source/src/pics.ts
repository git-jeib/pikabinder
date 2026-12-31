import back from './back.webp'
import sticker from './sticker.webp'

// used in more than one place. Made while the page starts, else the build packs the whole picture again at every place
export const [BACK, STICKER] = [back, sticker].map(String)
