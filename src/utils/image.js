// Ask the image host for a copy that fits the screen instead of the original upload
// (some originals are over 2 MB; a 600px card copy is about 60 KB).
export function sized(url, w) {
  if (!url) return url
  if (url.includes('res.cloudinary.com') && /\/image\/upload\/v\d/.test(url)) {
    return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${w}/`)
  }
  if (url.startsWith('https://images.unsplash.com/')) {
    const u = new URL(url)
    u.searchParams.set('w', w)
    u.searchParams.set('q', '70')
    u.searchParams.set('auto', 'format')
    return u.toString()
  }
  return url
}
