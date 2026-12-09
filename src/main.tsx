import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import { App } from "./App"
import { ToastProvider } from "./components/ui"
import { StoreProvider } from "./store"
import "./styles.css"

const root = document.getElementById("root")
if (!root) throw new Error("Elemento raiz ausente")

createRoot(root).render(
  <StrictMode>
    <StoreProvider>
      <ToastProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ToastProvider>
    </StoreProvider>
  </StrictMode>,
)
