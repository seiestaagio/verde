import { Navigate, Route, Routes } from "react-router-dom"
import { Shell } from "./components/Shell"
import { ClientSheet } from "./pages/ClientSheet"
import { Clients } from "./pages/Clients"
import { Dashboard } from "./pages/Dashboard"
import { Expenses } from "./pages/Expenses"
import { Interns } from "./pages/Interns"
import { Login } from "./pages/Login"
import { Offers } from "./pages/Offers"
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
        <Route path="/clientes" element={<Clients />} />
        <Route path="/clientes/:clientId" element={<ClientSheet />} />
        <Route path="/estagiarios" element={<Interns />} />
        <Route path="/ofertas" element={<Offers />} />
        <Route path="/financeiro" element={<Expenses />} />
        <Route path="/despesas" element={<Navigate to="/financeiro" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
