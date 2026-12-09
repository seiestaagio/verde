import { Navigate, Route, Routes } from "react-router-dom"
import { Shell } from "./components/Shell"
import { Boletos } from "./pages/Boletos"
import { Dashboard } from "./pages/Dashboard"
import { FolhaCliente, FolhaLista } from "./pages/Folha"
import { Login } from "./pages/Login"
import { Pendencias } from "./pages/Pendencias"
import { Pix } from "./pages/Pix"
import { Unidades } from "./pages/Unidades"
import { useStore } from "./store"

function Private() {
  const { session } = useStore()
  if (!session) return <Navigate to="/entrar" replace />
  return <Shell />
}

export function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<Login />} />
      <Route element={<Private />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/folha" element={<FolhaLista />} />
        <Route path="/folha/:clientId" element={<FolhaCliente />} />
        <Route path="/boletos" element={<Boletos />} />
        <Route path="/pix" element={<Pix />} />
        <Route path="/pendencias" element={<Pendencias />} />
        <Route path="/unidades" element={<Unidades />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
