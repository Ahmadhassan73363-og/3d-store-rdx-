import { useRef } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  DoorOpen,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AISLE_WAYPOINTS, useStore } from '../store/useStore';
import { playHotspotChime } from '../utils/sound';

export function StoreHUD() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const products = useStore((s) => s.products);
  const currentWaypointIndex = useStore((s) => s.currentWaypointIndex);
  const setWaypointIndex = useStore((s) => s.setWaypointIndex);
  const setActiveHotspot = useStore((s) => s.setActiveHotspot);
  const enterGloveRoom = useStore((s) => s.enterGloveRoom);
  const exitToMainArena = useStore((s) => s.exitToMainArena);
  const cart = useStore((s) => s.cart);
  const isCartOpen = useStore((s) => s.isCartOpen);
  const toggleCart = useStore((s) => s.toggleCart);
  const updateQuantity = useStore((s) => s.updateQuantity);
  const removeFromCart = useStore((s) => s.removeFromCart);
  const clearCart = useStore((s) => s.clearCart);
  const isGuidedTour = useStore((s) => s.isGuidedTour);
  const setGuidedTour = useStore((s) => s.setGuidedTour);
  const soundEnabled = useStore((s) => s.soundEnabled);
  const toggleSound = useStore((s) => s.toggleSound);
  const customGlbUrl = useStore((s) => s.customGlbUrl);
  const customGlbName = useStore((s) => s.customGlbName);
  const setCustomGlb = useStore((s) => s.setCustomGlb);
  const checkoutSuccess = useStore((s) => s.checkoutSuccess);
  const setCheckoutSuccess = useStore((s) => s.setCheckoutSuccess);

  const currentWaypoint = AISLE_WAYPOINTS[currentWaypointIndex] || AISLE_WAYPOINTS[0];
  const isInsideVault = currentWaypoint.room === 'vault';
  const vaultGloves = products.filter((p) => p.room === 'vault');
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  const totalPrice = cart.reduce((acc, item) => acc + item.numericPrice * item.quantity, 0);

  const goPrev = () => {
    setGuidedTour(false);
    setWaypointIndex(
      (currentWaypointIndex - 1 + AISLE_WAYPOINTS.length) % AISLE_WAYPOINTS.length
    );
  };

  const goNext = () => {
    setGuidedTour(false);
    setWaypointIndex((currentWaypointIndex + 1) % AISLE_WAYPOINTS.length);
  };

  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setCustomGlb(objectUrl, file.name);
  };

  const handleCheckout = () => {
    clearCart();
    setCheckoutSuccess(true);
  };

  return (
    <>
      {/* Top Showroom Header Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-4 z-40 flex items-start justify-between gap-4 px-4 sm:px-6">
        {/* Brand + Active Zone Pill */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/15 bg-neutral-950/70 px-4 py-2.5 text-white shadow-2xl backdrop-blur-xl">
          <div className="flex h-8 items-center rounded-lg bg-red-600 px-2.5 text-xs font-black tracking-widest uppercase">
            RDX
          </div>
          <div className="hidden sm:block">
            <div className="text-xs font-bold tracking-wider uppercase text-white">
              Sport Lines · 3D Virtual Store
            </div>
            <div className="text-[11px] text-neutral-400">
              {currentWaypoint.label} — {currentWaypoint.subtitle}
            </div>
          </div>
        </div>

        {/* Right Controls: Room Door Toggle, Quick Glove Jumps, Guided Tour, Sound, GLB */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Open / Exit Glove Room CTA */}
          {isInsideVault ? (
            <button
              type="button"
              onClick={() => {
                setGuidedTour(false);
                exitToMainArena();
                playHotspotChime(soundEnabled);
              }}
              className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-300/40 bg-neutral-950/80 px-3.5 py-2.5 text-xs font-bold tracking-wider uppercase text-amber-200 shadow-2xl backdrop-blur-xl transition hover:bg-neutral-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Main Arena</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setGuidedTour(false);
                enterGloveRoom();
                playHotspotChime(soundEnabled);
              }}
              className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-400/50 bg-amber-500/20 px-3.5 py-2.5 text-xs font-bold tracking-wider uppercase text-amber-200 shadow-2xl backdrop-blur-xl transition hover:bg-amber-500/35"
            >
              <DoorOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Open Glove Room</span>
            </button>
          )}

          {/* Quick Signature Glove Jump Pills */}
          <div className="hidden lg:flex items-center gap-1 rounded-2xl border border-white/15 bg-neutral-950/70 p-1.5 backdrop-blur-xl shadow-2xl">
            <Compass className="ml-2 mr-1 h-3.5 w-3.5 text-amber-400" />
            {vaultGloves.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setGuidedTour(false);
                  enterGloveRoom();
                  window.setTimeout(() => {
                    setActiveHotspot(p.id);
                    playHotspotChime(soundEnabled);
                  }, 120);
                }}
                className="cursor-pointer rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-neutral-300 transition hover:bg-white/10 hover:text-white"
              >
                {p.colorway ?? p.name.replace('RDX ', '')}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setGuidedTour(!isGuidedTour)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-bold tracking-wider uppercase shadow-2xl backdrop-blur-xl transition ${
              isGuidedTour
                ? 'border-red-500/60 bg-red-600/85 text-white'
                : 'border-white/15 bg-neutral-950/70 text-neutral-200 hover:bg-neutral-900/90 hover:text-white'
            }`}
          >
            {isGuidedTour ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isGuidedTour ? 'Pause Tour' : 'Walkthrough'}</span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'Mute UI chimes' : 'Enable UI chimes'}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-white/15 bg-neutral-950/70 text-neutral-200 shadow-2xl backdrop-blur-xl transition hover:bg-white/15 hover:text-white"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {/* Custom .GLB Loader */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf"
            onChange={handleGlbUpload}
            className="hidden"
          />
          {customGlbUrl ? (
            <button
              type="button"
              onClick={() => setCustomGlb(null, null)}
              title={`Loaded: ${customGlbName}. Click to restore built-in RDX store`}
              className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-500/40 bg-amber-500/20 px-3 py-2.5 text-xs font-semibold text-amber-200 shadow-2xl backdrop-blur-xl hover:bg-amber-500/30"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Reset Store</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Preview custom Blender/AI .glb with HOTSPOT_* anchors"
              className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-white/15 bg-neutral-950/70 px-3 py-2.5 text-xs font-semibold text-neutral-300 shadow-2xl backdrop-blur-xl transition hover:bg-white/15 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Load .GLB</span>
            </button>
          )}
        </div>
      </header>

      {/* Bottom Glassmorphic Aisle Navigation Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex flex-col items-center gap-2 px-4">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-white/20 bg-neutral-950/75 p-2 text-white shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-xl">
          <div className="hidden items-center gap-1 md:flex">
            {AISLE_WAYPOINTS.map((wp, idx) => (
              <button
                key={wp.id}
                type="button"
                onClick={() => {
                  setGuidedTour(false);
                  setWaypointIndex(idx);
                }}
                className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold tracking-wider transition ${
                  currentWaypointIndex === idx
                    ? 'bg-white text-neutral-950 shadow'
                    : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {wp.label}
              </button>
            ))}
          </div>

          <div className="mx-1 hidden h-5 w-px bg-white/15 md:block" />

          {/* Mobile current zone pill */}
          <div className="px-2 text-xs font-bold tracking-wider uppercase md:hidden">
            {currentWaypoint.label}
          </div>

          {/* Step Forward / Backward Aisle Arrows */}
          <button
            type="button"
            onClick={goPrev}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/10 transition hover:bg-white/20"
            title="Previous Aisle (Left Arrow)"
            aria-label="Previous Aisle"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/10 transition hover:bg-white/20"
            title="Next Aisle (Right Arrow)"
            aria-label="Next Aisle"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="mx-1 h-5 w-px bg-white/15" />

          {/* Cart Button with Live Badge */}
          <button
            type="button"
            onClick={() => toggleCart()}
            className="relative flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-3.5 text-xs font-bold tracking-wider transition hover:bg-white/20"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>CART</span>
            {totalItems > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                {totalItems}
              </span>
            )}
          </button>
        </div>

        <div className="hidden sm:block text-[11px] text-neutral-400/90 select-none">
          Drag to look around · Click any glowing hotspot to inspect · Keys 1–6 or Arrows to glide aisles
        </div>
      </div>

      {/* Slide-Out Shopping Cart Drawer */}
      {isCartOpen && (
        <div
          onClick={() => toggleCart(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-sm flex-col border-l border-white/15 bg-neutral-950/90 p-6 text-white shadow-2xl backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-red-500" />
                <h2 className="text-base font-extrabold tracking-wider uppercase">
                  Your Gear Bag
                </h2>
              </div>
              <button
                type="button"
                onClick={() => toggleCart(false)}
                className="cursor-pointer rounded-lg p-1.5 text-neutral-400 transition hover:bg-white/10 hover:text-white"
                aria-label="Close cart"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
              {checkoutSuccess ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
                  <CheckCircle2 className="h-10 w-10 text-emerald-400" />
                  <h3 className="mt-3 text-sm font-bold uppercase tracking-wider text-white">
                    Order Confirmed
                  </h3>
                  <p className="mt-1.5 text-xs text-neutral-300">
                    Your RDX combat gear is queued for dispatch. Ready to explore more aisles?
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleCart(false)}
                    className="mt-4 cursor-pointer rounded-xl bg-white px-4 py-2 text-xs font-bold uppercase text-neutral-950 hover:bg-neutral-200"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-center">
                  <p className="text-sm font-medium text-neutral-300">Your gear bag is empty.</p>
                  <p className="mt-1.5 text-xs text-neutral-400">
                    Click any glowing hotspot in the 3D showroom to inspect specs and add gear.
                  </p>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.id}-${item.selectedSize}`}
                    className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold tracking-wide">{item.name}</p>
                        <p className="mt-0.5 text-[11px] text-neutral-400">
                          Variant: <span className="text-neutral-200">{item.selectedSize}</span> ·{' '}
                          {item.price}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id, item.selectedSize)}
                        className="cursor-pointer rounded-lg p-1 text-neutral-400 transition hover:bg-red-500/20 hover:text-red-400"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-neutral-900/70 p-0.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.selectedSize, -1)}
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-neutral-300 hover:bg-white/10 hover:text-white"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-6 text-center text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.selectedSize, 1)}
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-neutral-300 hover:bg-white/10 hover:text-white"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-xs font-bold text-white">
                        ${(item.numericPrice * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && !checkoutSuccess && (
              <div className="border-t border-white/10 pt-4">
                <div className="mb-2 flex justify-between text-xs text-neutral-400">
                  <span>Shipping</span>
                  <span className="text-emerald-400 font-semibold">FREE EXPRESS</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold">
                  <span>Subtotal</span>
                  <span>${totalPrice.toFixed(2)}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCheckout}
                  className="mt-4 w-full cursor-pointer rounded-xl bg-red-600 py-3 text-xs font-bold tracking-widest uppercase text-white shadow-lg shadow-red-600/30 transition hover:bg-red-500 active:scale-[0.98]"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
