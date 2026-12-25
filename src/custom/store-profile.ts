// Victory Sports storefront profile & gallery configuration.
// Location fields can be filled directly when the owner supplies their Google Maps details.

export type GalleryPhoto = {
	id: string;
	title: string;
	caption: string;
	src: string;
	area: string;
};

export type StoreLocationProfile = {
	businessName: string;
	tagline: string;
	aboutLead: string;
	aboutDetails: string;
	address: string;
	hours: string;
	phone: string;
	whatsappNumber: string;
	whatsappDisplay: string;
	mapsUrl: string;
	googleReviewUrl: string;
	pickupNote: string;
	deliveryNote: string;
};

export const VICTORY_PROFILE: StoreLocationProfile = {
	businessName: "Victory Sports Hub UG",
	tagline: "Locked in to bring you nothing but the BEST jerseys and boots. We don't compromise on quality.",
	aboutLead:
		"Victory Sports Hub UG (Arua Park Plaza, Shop A2-144, Ben Kiwanuka Street, Kampala) brings together one-of-one archival match shirts, in-house front-and-back jersey customization, full squad kits, and a custom footwear & charm studio.",
	aboutDetails:
		"Every vintage garment on our rack is measured flat and inspected by hand. For custom jerseys and team kits, you can pick an existing shirt for name-and-number printing or design your own front, back, crest, sponsor, and colorway from scratch.",
	address: "Arua Park Plaza, BEN KIWANUKA STREET, Shop A2-144, Kampala",
	hours: "Open 8 am – 8 pm (Mon - Sat)",
	phone: "0744 899208",
	whatsappNumber: "256744899208",
	whatsappDisplay: "+256 744 899208",
	mapsUrl: "https://maps.google.com/?q=Arua+Park+Plaza+Kampala",
	googleReviewUrl: "https://www.google.com/maps/search/?api=1&query=Victory+Sports+Hub+UG+Arua+Park+Plaza+Kampala",
	pickupNote: "Order online via WhatsApp checkout and choose Store Pickup — visit us at Arua Park Plaza A2-144, Kampala.",
	deliveryNote:
		"Select Delivery at checkout to attach your pinned GPS location link right into your WhatsApp order for our Kampala dispatch rider.",
};

export const DEFAULT_GALLERY_PHOTOS: GalleryPhoto[] = [
	{
		id: "store-video-tour",
		title: "Victory Sports Hub Store Tour",
		caption: "Inside our showroom at Arua Park Plaza, Kampala — premium jerseys, boots, and display racks.",
		src: "/assets/aistudio/Victory_Sports_Hub_Arua_Park_Plaza__Shop_A2-178__Kampala_953ecba8.mp4",
		area: "Showroom Video",
	},
	{
		id: "store-video-quality",
		title: "Locked In For The Best Quality",
		caption: "Matchday jerseys, boots, and same-day pressings at Victory Sports Hub UG.",
		src: "/assets/aistudio/Locked_in_to_bring_you_nothing_but_the_BEST_jerseys_and_boots___HUSS_HUSS__We_don_t_compromise_on_quality_593db688.mp4",
		area: "Showroom Video",
	},
	{
		id: "store-rack",
		title: "The Main Chrome Rail & Jersey Wall",
		caption: "One-of-one archival kits, classic polo jerseys, and framed heritage shirts along the main floor.",
		src: "/gallery/store-rack.jpg",
		area: "Showroom Floor",
	},
	{
		id: "custom-studio",
		title: "Custom Print & Heat-Press Bench",
		caption: "In-house numbering, player names, woven crests, and front-and-back sponsor pressing.",
		src: "/gallery/custom-studio.jpg",
		area: "Custom Studio",
	},
	{
		id: "footwear-wall",
		title: "Footwear & Lace Jewelry Wall",
		caption: "Match cleats, court trainers, custom metallic dubraes, and personalized heel patches.",
		src: "/gallery/footwear-wall.jpg",
		area: "Footwear Bar",
	},
	{
		id: "showroom-lounge",
		title: "Heritage Gallery & Fitting Lounge",
		caption: "Framed tournament classics beside our try-on lounge and order pickup counter.",
		src: "/gallery/showroom-lounge.jpg",
		area: "Pickup & Lounge",
	},
];
