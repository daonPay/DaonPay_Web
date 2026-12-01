// 지도 라이브러리(Leaflet)를 필요할 때 한 번만 불러와요. (public/vendor/leaflet)
let loading = null

export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = '/vendor/leaflet/leaflet.css'
    document.head.appendChild(css)
    const js = document.createElement('script')
    js.src = '/vendor/leaflet/leaflet.js'
    js.onload = () => resolve(window.L)
    js.onerror = () => {
      loading = null
      reject(new Error('지도를 불러오지 못했어요.'))
    }
    document.head.appendChild(js)
  })
  return loading
}
