import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SHOP } from "../../custom/shop.config";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import { useWishlistStore, type WishlistItem } from "../../lib/wishlist";
import { signUp as recordLead } from "../signup.functions";
import { useStoreSettings } from "../store-settings";
import {
	fetchSupabaseCustomerByEmail,
	upsertSupabaseCustomer,
} from "../supabase-store";

type AuthMode = "signup" | "signin" | "welcome";

interface StoredProfile {
	name: string;
	email: string;
	phone: string;
	promoCode: string;
	savedAt: number;
	authUserId?: string | null;
}

export interface SignupModalProps {
	open: boolean;
	onClose: () => void;
}

function mergeWishlists(remote: WishlistItem[], local: WishlistItem[]): WishlistItem[] {
	const seen = new Set<string>();
	const merged: WishlistItem[] = [];
	for (const item of [...local, ...remote]) {
		const key = item.id || item.slug;
		if (!key || seen.has(key)) continue;
		seen.add(key);
		merged.push(item);
	}
	return merged;
}

export function SignupModal({ open, onClose }: SignupModalProps) {
	const [mounted, setMounted] = useState(false);
	const [mode, setMode] = useState<AuthMode>("signup");
	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [shaking, setShaking] = useState(false);
	const [copied, setCopied] = useState(false);
	const [profile, setProfile] = useState<StoredProfile | null>(null);

	const wishlistItems = useWishlistStore((s) => s.items);
	const replaceWishlist = useWishlistStore((s) => s.replaceItems);
	const shakeTimerRef = useRef<number | null>(null);

	const settings = useStoreSettings();
	const welcomeEnabled = settings.welcomeDiscountEnabled && settings.welcomePercent > 0;
	const promoCode = welcomeEnabled ? (settings.welcomeCode || SHOP.signup.code || "") : "";

	useEffect(() => {
		setMounted(true);
	}, []);

	const triggerShake = (msg: string) => {
		setError(msg);
		setNotice(null);
		setShaking(false);
		if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
		window.requestAnimationFrame(() => {
			setShaking(true);
			shakeTimerRef.current = window.setTimeout(() => setShaking(false), 460);
		});
	};

	// Close on Escape and lock background scroll while open
	useEffect(() => {
		if (!open || typeof document === "undefined") return;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener("keydown", onKey);
		};
	}, [open, onClose]);

	// Hydrate saved customer profile when opening
	useEffect(() => {
		if (typeof window === "undefined" || !open) return;
		setError(null);
		setNotice(null);
		setCopied(false);
		try {
			const raw = window.localStorage.getItem("victory_customer_profile");
			if (raw) {
				const parsed = JSON.parse(raw) as StoredProfile;
				if (parsed?.email) {
					setProfile(parsed);
					setName(parsed.name || "");
					setPhone(parsed.phone || "");
					setEmail(parsed.email || "");
					setMode("welcome");
					return;
				}
			}
		} catch {
			// ignore storage errors
		}
		setProfile(null);
		setMode("signup");
	}, [open]);

	if (!open || !mounted || typeof document === "undefined") return null;

	const persistLocalProfile = (next: StoredProfile) => {
		setProfile(next);
		try {
			window.localStorage.setItem("victory_customer_profile", JSON.stringify(next));
			window.localStorage.setItem("victory_welcome_promo", next.promoCode || promoCode);
			window.dispatchEvent(new Event("victory:promo-applied"));
		} catch {
			// ignore quota
		}
	};

	const handleSignUp = async (e: React.FormEvent) => {
		e.preventDefault();
		if (submitting) return;
		setError(null);
		setNotice(null);

		const cleanName = name.trim();
		const cleanPhone = phone.trim();
		const cleanEmail = email.trim().toLowerCase();

		if (!cleanName) {
			triggerShake("Please enter your name.");
			return;
		}
		if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
			triggerShake("Please enter a valid email address.");
			return;
		}
		if (!cleanPhone || cleanPhone.length < 6) {
			triggerShake("Please enter a valid WhatsApp or phone number.");
			return;
		}
		if (isSupabaseConfigured && password.length < 6) {
			triggerShake("Please choose a password with at least 6 characters.");
			return;
		}

		setSubmitting(true);
		try {
			let authUserId: string | null = null;
			let extraNotice: string | null = null;

			if (isSupabaseConfigured && password.length >= 6) {
				const { data: authData, error: authErr } = await supabase.auth.signUp({
					email: cleanEmail,
					password,
					options: {
						data: { name: cleanName, phone: cleanPhone },
					},
				});

				if (authErr) {
					const lower = authErr.message.toLowerCase();
					if (lower.includes("already registered") || lower.includes("already exists")) {
						triggerShake("This email already has an account. Switch to Sign In instead.");
						setSubmitting(false);
						return;
					}
					if (lower.includes("rate limit")) {
						triggerShake("Too many attempts right now. Please wait a minute and try again.");
						setSubmitting(false);
						return;
					}
					triggerShake(authErr.message || "Could not create your account. Please try again.");
					setSubmitting(false);
					return;
				}
				authUserId = authData.user?.id ?? null;
				if (authData.user && !authData.session) {
					extraNotice =
						"Your profile is saved! (Tip: disable 'Confirm email' in Supabase Auth for instant sign-in.)";
				}
			}

			const saved = await upsertSupabaseCustomer({
				name: cleanName,
				email: cleanEmail,
				phone: cleanPhone,
				promoCode,
				authUserId,
				wishlist: wishlistItems,
			});

			if (!saved.ok) {
				triggerShake(saved.error || "Could not save your profile right now.");
				setSubmitting(false);
				return;
			}

			void recordLead({
				data: {
					email: cleanEmail,
					page: typeof window !== "undefined" ? window.location.href : null,
				},
			}).catch(() => {});

			persistLocalProfile({
				name: cleanName,
				email: cleanEmail,
				phone: cleanPhone,
				promoCode: saved.customer.promoCode || promoCode,
				authUserId: saved.customer.authUserId ?? authUserId,
				savedAt: Date.now(),
			});
			setPassword("");
			setNotice(extraNotice);
			setMode("welcome");
		} catch (err) {
			triggerShake(err instanceof Error ? err.message : "Something went wrong. Please try again.");
		} finally {
			setSubmitting(false);
		}
	};

	const handleSignIn = async (e: React.FormEvent) => {
		e.preventDefault();
		if (submitting) return;
		setError(null);
		setNotice(null);

		const cleanEmail = email.trim().toLowerCase();
		if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
			triggerShake("Please enter a valid email address.");
			return;
		}
		if (isSupabaseConfigured && !password) {
			triggerShake("Please enter your password.");
			return;
		}

		setSubmitting(true);
		try {
			let authUserId: string | null = null;
			let authMetaName = "";
			let authMetaPhone = "";

			if (isSupabaseConfigured) {
				const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
					email: cleanEmail,
					password,
				});
				if (authErr) {
					const lower = authErr.message.toLowerCase();
					if (lower.includes("email not confirmed")) {
						triggerShake(
							"Your email isn't confirmed yet. Disable 'Confirm email' in Supabase Auth or check your inbox.",
						);
					} else if (lower.includes("invalid login credentials")) {
						triggerShake("Incorrect email or password. Please check and try again.");
					} else {
						triggerShake(authErr.message || "Could not sign in right now.");
					}
					setSubmitting(false);
					return;
				}
				authUserId = authData.user?.id ?? null;
				const meta = authData.user?.user_metadata as { name?: string; phone?: string } | undefined;
				authMetaName = meta?.name ?? "";
				authMetaPhone = meta?.phone ?? "";
			}

			const existing = await fetchSupabaseCustomerByEmail(cleanEmail);
			if (!isSupabaseConfigured && !existing) {
				triggerShake("No saved profile found for that email. Please sign up first.");
				setSubmitting(false);
				return;
			}

			const mergedWishlist = mergeWishlists(existing?.wishlist ?? [], wishlistItems);
			replaceWishlist(mergedWishlist);

			const finalName = existing?.name || authMetaName || cleanEmail.split("@")[0];
			const finalPhone = existing?.phone || authMetaPhone || "";
			const finalPromo = existing?.promoCode || promoCode;

			// Sync merged wishlist back to customer record
			void upsertSupabaseCustomer({
				name: finalName,
				email: cleanEmail,
				phone: finalPhone,
				promoCode: finalPromo,
				authUserId: authUserId ?? existing?.authUserId ?? null,
				wishlist: mergedWishlist,
			});

			persistLocalProfile({
				name: finalName,
				email: cleanEmail,
				phone: finalPhone,
				promoCode: finalPromo,
				authUserId: authUserId ?? existing?.authUserId ?? null,
				savedAt: Date.now(),
			});
			setPassword("");
			setMode("welcome");
		} catch (err) {
			triggerShake(err instanceof Error ? err.message : "Could not sign in. Please try again.");
		} finally {
			setSubmitting(false);
		}
	};

	const handleSignOut = async () => {
		try {
			if (isSupabaseConfigured) {
				await supabase.auth.signOut().catch(() => {});
			}
			window.localStorage.removeItem("victory_customer_profile");
		} catch {}
		setProfile(null);
		setPassword("");
		setError(null);
		setNotice(null);
		setMode("signin");
	};

	const handleCopyCode = () => {
		const code = profile?.promoCode || promoCode;
		try {
			void navigator.clipboard.writeText(code);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 2200);
		} catch {
			// clipboard fallback not critical
		}
	};

	return createPortal(
		<div
			className="vs-signup-backdrop"
			role="presentation"
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div
				className={`vs-signup-modal${shaking ? " vs-modal-shake" : ""}`}
				role="dialog"
				aria-modal="true"
				aria-label={mode === "welcome" ? "Your Victory Sports profile" : "Sign up or sign in"}
			>
				{/* Header */}
				<div className="vs-signup-head">
					<div style={{ minWidth: 0 }}>
						<strong style={{ fontSize: 16, color: "#121212", display: "block", lineHeight: 1.2 }}>
							{mode === "welcome"
								? `Welcome, ${profile?.name || "Member"}`
								: mode === "signin"
									? "Sign In"
									: welcomeEnabled
										? `Create Account · ${settings.welcomePercent}% Off`
										: "Create Account"}
						</strong>
						<div style={{ fontSize: 12, color: "#5D5C57", marginTop: 2 }}>
							{mode === "welcome"
								? "Profile & wishlist synced"
								: welcomeEnabled && promoCode
									? `Save your wishlist and unlock code ${promoCode}`
									: "Save your wishlist and track your orders"}
						</div>
					</div>
					<button
						type="button"
						className="vs-signup-close"
						onClick={onClose}
						aria-label="Close popup"
					>
						✕
					</button>
				</div>

				{/* Compact Tabs */}
				{mode !== "welcome" ? (
					<div className="vs-signup-tabs" role="tablist" aria-label="Account mode">
						<button
							type="button"
							role="tab"
							aria-selected={mode === "signup"}
							className="vs-signup-tab"
							data-active={mode === "signup" ? "true" : undefined}
							onClick={() => {
								setMode("signup");
								setError(null);
								setNotice(null);
							}}
						>
							Sign Up
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={mode === "signin"}
							className="vs-signup-tab"
							data-active={mode === "signin" ? "true" : undefined}
							onClick={() => {
								setMode("signin");
								setError(null);
								setNotice(null);
							}}
						>
							Sign In
						</button>
					</div>
				) : null}

				{/* Body */}
				<div className="vs-signup-body">
					{error ? (
						<div className="vs-signup-error" role="alert">
							<span aria-hidden="true">⚠</span>
							<span>{error}</span>
						</div>
					) : null}

					{notice ? (
						<div
							style={{
								background: "#eff6ff",
								border: "1px solid #93c5fd",
								color: "#1e3a8a",
								padding: "9px 12px",
								borderRadius: 10,
								fontSize: 12,
								lineHeight: 1.4,
							}}
						>
							{notice}
						</div>
					) : null}

					{mode === "signup" ? (
						<form id="vs-auth-form" onSubmit={(e) => void handleSignUp(e)} style={{ display: "grid", gap: 9 }}>
							<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
								<div className="vs-field">
									<label htmlFor="su-name">Full Name</label>
									<input
										id="su-name"
										type="text"
										autoComplete="name"
										placeholder="Kenneth Okello"
										value={name}
										onChange={(e) => {
											setName(e.target.value);
											if (error) setError(null);
										}}
									/>
								</div>

								<div className="vs-field">
									<label htmlFor="su-phone">WhatsApp / Phone</label>
									<input
										id="su-phone"
										type="tel"
										autoComplete="tel"
										placeholder="+256 7XX..."
										value={phone}
										onChange={(e) => {
											setPhone(e.target.value);
											if (error) setError(null);
										}}
									/>
								</div>
							</div>

							<div className="vs-field">
								<label htmlFor="su-email">Email Address</label>
								<input
									id="su-email"
									type="email"
									autoComplete="email"
									placeholder="you@gmail.com"
									value={email}
									onChange={(e) => {
										setEmail(e.target.value);
										if (error) setError(null);
									}}
								/>
							</div>

							{isSupabaseConfigured ? (
								<div className="vs-field">
									<label htmlFor="su-pass">Password</label>
									<input
										id="su-pass"
										type="password"
										autoComplete="new-password"
										placeholder="At least 6 characters"
										value={password}
										onChange={(e) => {
											setPassword(e.target.value);
											if (error) setError(null);
										}}
									/>
								</div>
							) : null}

							<button
								type="submit"
								className="vs-auth-btn"
								disabled={submitting}
								style={{ marginTop: 4 }}
							>
								{submitting
									? "Creating account..."
									: welcomeEnabled && promoCode
										? `Sign Up & Unlock ${promoCode}`
										: "Create Account"}
							</button>
						</form>
					) : null}

					{mode === "signin" ? (
						<form id="vs-auth-form" onSubmit={(e) => void handleSignIn(e)} style={{ display: "grid", gap: 9 }}>
							<div className="vs-field">
								<label htmlFor="si-email">Email Address</label>
								<input
									id="si-email"
									type="email"
									autoComplete="email"
									placeholder="you@gmail.com"
									value={email}
									onChange={(e) => {
										setEmail(e.target.value);
										if (error) setError(null);
									}}
								/>
							</div>

							{isSupabaseConfigured ? (
								<div className="vs-field">
									<label htmlFor="si-pass">Password</label>
									<input
										id="si-pass"
										type="password"
										autoComplete="current-password"
										placeholder="Your password"
										value={password}
										onChange={(e) => {
											setPassword(e.target.value);
											if (error) setError(null);
										}}
									/>
								</div>
							) : null}

							<button
								type="submit"
								className="vs-auth-btn"
								disabled={submitting}
								style={{ marginTop: 4 }}
							>
								{submitting ? "Signing in..." : "Sign In"}
							</button>
						</form>
					) : null}

					{mode === "welcome" && profile ? (
						<div style={{ display: "grid", gap: 10 }}>
							<div
								style={{
									background: "#f3f4f6",
									borderRadius: 12,
									padding: "10px 12px",
									fontSize: 13,
									display: "grid",
									gap: 4,
									color: "#121212",
								}}
							>
								<div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
									<span style={{ color: "#6b7280" }}>Email</span>
									<strong style={{ wordBreak: "break-all" }}>{profile.email}</strong>
								</div>
								{profile.phone ? (
									<div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
										<span style={{ color: "#6b7280" }}>Phone</span>
										<strong>{profile.phone}</strong>
									</div>
								) : null}
								<div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
									<span style={{ color: "#6b7280" }}>Saved Wishlist</span>
									<strong>{wishlistItems.length} items</strong>
								</div>
							</div>

							{welcomeEnabled && promoCode ? (
								<div
									style={{
										border: "2px dashed #2236FF",
										borderRadius: 12,
										padding: "10px 12px",
										background: "rgba(34, 54, 255, 0.05)",
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
										gap: 10,
									}}
								>
									<div>
										<div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600 }}>
											{settings.welcomePercent}% Welcome Code
										</div>
										<strong style={{ fontSize: 18, letterSpacing: 1.5, color: "#2236FF", fontFamily: "monospace" }}>
											{promoCode}
										</strong>
									</div>
									<button
										type="button"
										onClick={handleCopyCode}
										style={{
											background: copied ? "#16a34a" : "#2236FF",
											color: "#ffffff",
											border: "none",
											padding: "8px 14px",
											borderRadius: 999,
											fontSize: 12,
											fontWeight: 700,
											whiteSpace: "nowrap",
											cursor: "pointer",
										}}
									>
										{copied ? "Copied ✓" : "Copy"}
									</button>
								</div>
							) : null}

							<div style={{ display: "flex", gap: 8 }}>
								<button
									type="button"
									className="vs-auth-btn-secondary"
									onClick={() => void handleSignOut()}
									style={{ flex: 1 }}
								>
									Sign Out
								</button>
								<button
									type="button"
									className="vs-auth-btn"
									onClick={onClose}
									style={{ flex: 1.5 }}
								>
									Continue Shopping
								</button>
							</div>
						</div>
					) : null}
				</div>
			</div>
		</div>,
		document.body,
	);
}
