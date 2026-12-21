import './style.css'

const params = new URLSearchParams(location.search)
if (params.get('example') === 'school' || location.pathname === '/school') {
  import('./school/School.tsx')
} else {
  import('./festival.js')
}
