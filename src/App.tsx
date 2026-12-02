import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, X } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { EssentialsView } from './components/EssentialsView';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { OrderConfirmationView } from './components/OrderConfirmationView';
import { ProductModal } from './components/ProductModal';
import { ServicesView } from './components/ServicesView';
import { StudentDashboardView } from './components/StudentDashboardView';
import { useCampusStore } from './hooks/useCampusStore';
import { formatFirestoreErrorMessage } from './lib/firebase';
import { Order, PageView, Product, ProductCategory } from './types/campus';

const VALID_VIEWS: PageView[] = [
  'home',
  'essentials',
  'services',
  'checkout',
  'order-confirmation',
  'student',
  'admin',
];

function getInitialView(): PageView {
  if (typeof window === 'undefined') return 'home';
  const hash = window.location.hash.replace('#', '') as PageView;
  return VALID_VIEWS.includes(hash) ? hash : 'home';
}

export default function App() {
  const store = useCampusStore();

  const [currentView, setCurrentView] = useState<PageView>(getInitialView);
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [inspectedProductId, setInspectedProductId] = useState<string | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<{ message: string; variant: 'success' | 'error' } | null>(
    null
  );

  const inspectedProduct = useMemo(
    () => (inspectedProductId ? store.products.find((p) => p.id === inspectedProductId) ?? null : null),
    [inspectedProductId, store.products]
  );

  const handleInspectProduct = useCallback((product: Product) => {
    setInspectedProductId(product.id);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const next = window.location.hash.replace('#', '') as PageView;
      if (VALID_VIEWS.includes(next)) {
        setCurrentView(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.variant === 'error' ? 7000 : 2800;
    const timer = window.setTimeout(() => setToast(null), duration);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const navigate = useCallback((view: PageView, category?: ProductCategory) => {
    if (category) {
      setSelectedCategory(category);
    }
    setCurrentView(view);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${view}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleAddToCart = useCallback(
    (productId: string) => {
      const added = store.addToCart(productId, 1);
      if (added) {
        const prod = store.products.find((p) => p.id === productId);
        if (prod) {
          showToast(`Added "${prod.name}" to your Campus Bag`);
        }
      }
    },
    [store, showToast]
  );

  const handleOrderConfirmed = useCallback(
    (order: Order) => {
      setActiveOrderId(order.id);
      setLastPlacedOrder(order);
      navigate('order-confirmation');
      showToast(`Order ${order.id} saved to Firestore`);
    },
    [navigate, showToast]
  );

  const handleInspectOrder = useCallback(
    (order: Order) => {
      setActiveOrderId(order.id);
      setLastPlacedOrder(order);
      navigate('order-confirmation');
    },
    [navigate]
  );

  const activeOrder = useMemo(() => {
    if (activeOrderId) {
      const liveMatch = store.orders.find((o) => o.id === activeOrderId);
      if (liveMatch) return liveMatch;
    }
    if (lastPlacedOrder) return lastPlacedOrder;
    return store.myOrders[0] ?? store.orders[0] ?? null;
  }, [activeOrderId, lastPlacedOrder, store.orders, store.myOrders]);

  const handleSignIn = useCallback(async () => {
    const ok = await store.signInWithGoogle();
    if (ok) {
      showToast('Signed in to CampusEase');
    }
  }, [store, showToast]);

  const handleSignOut = useCallback(async () => {
    await store.signOutUser();
    showToast('Signed out of CampusEase');
  }, [store, showToast]);

  useEffect(() => {
    if (store.authError) {
      showToast(store.authError, 'error');
    }
  }, [store.authError, showToast]);

  if (store.fatalFirestoreError) {
    throw store.fatalFirestoreError;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#1A132B]">
      <Navbar
        currentView={currentView}
        cartCount={store.cartCount}
        products={store.products}
        searchQuery={searchQuery}
        user={store.user}
        authReady={store.authReady}
        authBusy={store.authBusy}
        isAdmin={store.isAdmin}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(query) => {
          setSearchQuery(query);
          setSelectedCategory('All');
          navigate('essentials');
        }}
        onSelectProduct={handleInspectProduct}
        onNavigate={(view) => {
          if (view === 'essentials') setSelectedCategory('All');
          navigate(view);
        }}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {currentView === 'home' && (
          <HomeView
            products={store.products}
            getProductQuantity={store.getProductQuantity}
            onAddToCart={handleAddToCart}
            onUpdateQty={store.updateCartQuantity}
            onInspectProduct={handleInspectProduct}
            onNavigate={navigate}
          />
        )}

        {currentView === 'essentials' && (
          <EssentialsView
            products={store.products}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            getProductQuantity={store.getProductQuantity}
            onAddToCart={handleAddToCart}
            onUpdateQty={store.updateCartQuantity}
            onInspectProduct={handleInspectProduct}
          />
        )}

        {currentView === 'services' && (
          <ServicesView
            user={store.user}
            authBusy={store.authBusy}
            authError={store.authError}
            onSignIn={() => void store.signInWithGoogle()}
            profile={store.profile}
            onCreateBooking={async (input) => {
              const booking = await store.createServiceBooking(input);
              if (booking) {
                showToast(`Service booking ${booking.id} saved to Firestore`);
              }
              return booking;
            }}
            onNavigate={navigate}
          />
        )}

        {currentView === 'checkout' && (
          <CheckoutView
            user={store.user}
            authBusy={store.authBusy}
            authError={store.authError}
            onSignIn={() => void store.signInWithGoogle()}
            cartItems={store.cartItems}
            profile={store.profile}
            onUpdateQty={store.updateCartQuantity}
            onRemove={store.removeFromCart}
            onPlaceOrder={store.placeOrder}
            onOrderConfirmed={handleOrderConfirmed}
            onNavigate={navigate}
          />
        )}

        {currentView === 'order-confirmation' && (
          <OrderConfirmationView
            order={activeOrder}
            onAdvanceStatus={async (orderId, nextStatus) => {
              try {
                await store.updateOrderStatus(orderId, nextStatus);
                showToast(`Order ${orderId} updated to "${nextStatus}"`);
              } catch (err) {
                showToast(
                  formatFirestoreErrorMessage(err, 'Unable to update order status.'),
                  'error'
                );
              }
            }}
            onNavigate={navigate}
          />
        )}

        {currentView === 'student' && (
          <StudentDashboardView
            user={store.user}
            authReady={store.authReady}
            authBusy={store.authBusy}
            authError={store.authError}
            dataLoading={store.dataLoading}
            onSignIn={() => void store.signInWithGoogle()}
            onSignOut={() => void store.signOutUser()}
            profile={store.profile}
            orders={store.myOrders}
            bookings={store.myBookings}
            cartCount={store.cartCount}
            onUpdateProfile={store.updateProfile}
            onInspectOrder={handleInspectOrder}
            onNavigate={navigate}
          />
        )}

        {currentView === 'admin' && (
          <AdminDashboardView
            user={store.user}
            authReady={store.authReady}
            authBusy={store.authBusy}
            authError={store.authError}
            isAdmin={store.isAdmin}
            onSignIn={() => void store.signInWithGoogle()}
            onSignOut={() => void store.signOutUser()}
            onNavigate={navigate}
            products={store.products}
            orders={store.orders}
            bookings={store.bookings}
            onUpdateOrderStatus={async (id, status) => {
              try {
                await store.updateOrderStatus(id, status);
                showToast(`Order ${id} set to ${status}`);
              } catch (err) {
                showToast(
                  formatFirestoreErrorMessage(err, 'Unable to update order status.'),
                  'error'
                );
              }
            }}
            onUpdateBookingStatus={async (id, status) => {
              try {
                await store.updateBookingStatus(id, status);
                showToast(`Booking ${id} set to ${status}`);
              } catch (err) {
                showToast(
                  formatFirestoreErrorMessage(err, 'Unable to update booking status.'),
                  'error'
                );
              }
            }}
            onToggleProductAvailability={async (productId) => {
              try {
                await store.toggleProductAvailability(productId);
                showToast('Product availability updated in Firestore');
              } catch (err) {
                showToast(
                  formatFirestoreErrorMessage(err, 'Unable to update product availability.'),
                  'error'
                );
              }
            }}
            onSyncCatalogToFirestore={async () => {
              try {
                await store.syncCatalogToFirestore();
                showToast('All 20 catalog products synced to Firestore');
              } catch (err) {
                showToast(
                  formatFirestoreErrorMessage(err, 'Unable to sync catalog to Firestore.'),
                  'error'
                );
              }
            }}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />

      <CartDrawer
        isOpen={cartOpen}
        items={store.cartItems}
        subtotal={store.cartSubtotal}
        onClose={() => setCartOpen(false)}
        onUpdateQty={store.updateCartQuantity}
        onRemove={store.removeFromCart}
        onContinueShopping={() => {
          setCartOpen(false);
          navigate('essentials');
        }}
        onCheckout={() => {
          setCartOpen(false);
          navigate('checkout');
        }}
      />

      <ProductModal
        product={inspectedProduct}
        quantityInCart={inspectedProduct ? store.getProductQuantity(inspectedProduct.id) : 0}
        onClose={() => setInspectedProductId(null)}
        onAdd={handleAddToCart}
        onUpdateQty={store.updateCartQuantity}
        onOpenCart={() => setCartOpen(true)}
      />

      {toast && (
        <div
          role={toast.variant === 'error' ? 'alert' : 'status'}
          aria-live={toast.variant === 'error' ? 'assertive' : 'polite'}
          className={`fixed bottom-5 right-5 z-50 max-w-md rounded-xl px-4 py-3 shadow-xl border flex items-start gap-2.5 text-sm font-medium ${
            toast.variant === 'error'
              ? 'bg-[#450A0A] text-white border-rose-400/30'
              : 'bg-[#2A1254] text-white border-white/10'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 mt-0.5 ${
              toast.variant === 'error'
                ? 'bg-rose-500/25 text-rose-200'
                : 'bg-[#38BDF8]/20 text-[#7DD3FC]'
            }`}
          >
            {toast.variant === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
          </span>
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-white/70 hover:text-white p-0.5 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
