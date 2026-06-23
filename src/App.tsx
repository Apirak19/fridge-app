import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { Spinner } from './components/ui'
import Layout from './components/Layout'
import Auth from './pages/Auth'
import Inventory from './pages/Inventory'
import AddItem from './pages/AddItem'
import Menus from './pages/Menus'
import RecipeDetail from './pages/RecipeDetail'
import Purchases from './pages/Purchases'
import WasteLog from './pages/WasteLog'
import ShoppingList from './pages/ShoppingList'
import Settings from './pages/Settings'

export default function App() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  if (!session) return <Auth />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Inventory />} />
        <Route path="/add" element={<AddItem />} />
        <Route path="/menus" element={<Menus />} />
        <Route path="/menus/:id" element={<RecipeDetail />} />
        <Route path="/purchases" element={<Purchases />} />
        <Route path="/waste" element={<WasteLog />} />
        <Route path="/shopping" element={<ShoppingList />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
