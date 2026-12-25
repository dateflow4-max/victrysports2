export type PushNotificationPayload = {
	title: string;
	body: string;
	tag?: string;
	url?: string;
};

export async function requestPushPermission(): Promise<boolean> {
	if (typeof window === "undefined" || !("Notification" in window)) return false;
	if (Notification.permission === "granted") return true;
	if (Notification.permission === "denied") return false;
	const result = await Notification.requestPermission();
	return result === "granted";
}

export function showLocalNotification(payload: PushNotificationPayload) {
	if (typeof window === "undefined" || !("Notification" in window)) return;
	if (Notification.permission === "granted") {
		try {
			if (navigator.serviceWorker && navigator.serviceWorker.ready) {
				navigator.serviceWorker.ready.then((reg) => {
					reg.showNotification(payload.title, {
						body: payload.body,
						icon: "/favicon.ico",
						badge: "/favicon.ico",
						tag: payload.tag || "victory-notification",
						data: { url: payload.url || window.location.origin },
					});
				});
			} else {
				new Notification(payload.title, {
					body: payload.body,
					icon: "/favicon.ico",
				});
			}
		} catch {
			// fallback alert or silent
		}
	}
}
