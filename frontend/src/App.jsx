import { BrowserRouter } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import AppRoutes from './routes/AppRoutes';

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <CartProvider>
        <AppRoutes />
        <ToastContainer position="bottom-right" autoClose={3000} theme="colored" />
      </CartProvider>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
