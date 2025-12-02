import Login from './components/pages/Login'
import { Routes, Route } from 'react-router-dom'
import RouteGuard from './components/RouteGuard'
import Projects from './components/pages/Projects'
import Chats from './components/pages/Chats'

function App() {

  return (
    <Routes>

      <Route path="/sign-in" element={<Login />} />

      <Route path='/*' element={<RouteGuard isAuthenticated={true} />}>
        {/* <Route index element={<Dashboard />} /> */}
        {/* <Route path='inbox' element={<>Inbox</>} /> */}
        {/* <Route path='organization' element={<>Organization</>} /> */}
        <Route path='organization/*'>
          <Route index element={<>Organization</>} />
          <Route path=':id' element={<>Project Details</>} />
        </Route>
        <Route path='projects/*'>
          <Route index element={<Projects />} />
          <Route path=':id' element={<>Project Details</>} />
        </Route>
        <Route path='settings' element={<>Settings</>} />
        <Route path='chats' element={<Chats />} />
      </Route>
      
    </Routes>
  )
}

export default App
