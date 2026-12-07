// The sample white-label platform, Fennimoor: each customer runs a site on its own hostname.
// Everything here is invented.
export type Tenant = { id: string; host: string; name: string; kind: string; accent: string; items: string[] };

export const tenants: Tenant[] = [
  { id: "olive-ember", host: "www.olive-ember.example", name: "Olive & Ember", kind: "Restaurant", accent: "#8a3b12", items: ["Wood-fired flatbread", "Charred leeks", "Lamb shoulder", "Burnt honey tart", "Saffron rice", "Smoked aubergine"] },
  { id: "harbour-cycle", host: "shop.harbour-cycle.example", name: "Harbour Cycle Co.", kind: "Bike shop", accent: "#0f5d73", items: ["Gravel tyres 40c", "Commuter panniers", "Chain service", "Dynamo front light", "Bar tape, cork", "Workshop stand"] },
  { id: "fernhill-yoga", host: "fernhill-yoga.example", name: "Fernhill Yoga", kind: "Studio", accent: "#4a6b2a", items: ["Morning flow", "Beginners' course", "Weekend retreat", "Ten-class pass", "Prenatal class", "Private session"] },
];

// The sections a customer site has. A path under anything else is a page that does not exist.
export const sections = new Set(["", "menu", "about", "contact", "offers", "booking", "catalog", "account", "orders", "blog", "vendor", "search", "login", "api", "robots.txt", "sitemap.xml"]);

export const tenantById = (id: string) => tenants.find((t) => t.id === id);
export const tenantByHost = (host: string) => tenants.find((t) => t.host === host.toLowerCase().split(":")[0]);
