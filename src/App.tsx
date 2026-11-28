import { useEffect, useState } from 'react'
import { Home } from './components/Home'
import { EditorPage } from './components/EditorPage'
import { Toasts } from './components/ui'

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const f = () => setHash(location.hash)
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return hash
}

export default function App() {
  const hash = useHash()
  const m = /^#\/d\/([\w-]+)/.exec(hash)
  useEffect(() => {
    document.title = m ? 'Easel editor' : 'Easel'
  }, [m])
  return (
    <>
      {m ? <EditorPage key={m[1]} id={m[1]} /> : <Home key={hash} />}
      <Toasts />
    </>
  )
}
