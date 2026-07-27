import React, { useEffect, useMemo, useState } from "react";

const COMMUNITY_API =
  import.meta.env.VITE_API_URL || "http://localhost:8787/api";

const EVENT_FALLBACK = [
  {
    id: "event-1",
    slug: "free-microchipping-clinic",
    title: "Free Microchipping Clinic",
    description:
      "Free microchips for dogs and cats, with registration guidance and pet-loss prevention information.",
    category: "microchipping",
    eventDate: "2026-08-15T17:00:00.000Z",
    eventEndDate: "2026-08-15T21:00:00.000Z",
    locationName: "Paws Together Clinic",
    locationArea: "North County Area",
    city: "Martinez",
    county: "Contra Costa",
    stateCode: "CA",
    organizerName: "Paws Together Clinic",
    isFree: true,
    cost: "Free",
    registrationRequired: false,
    verified: true,
    tags: ["free", "microchipping"],
  },
  {
    id: "event-2",
    slug: "county-pet-preparedness",
    title: "County Pet Preparedness Workshop",
    description:
      "Build a practical evacuation plan and emergency kit for every pet in your household.",
    category: "preparedness",
    eventDate: "2026-08-22T20:00:00.000Z",
    eventEndDate: "2026-08-22T22:30:00.000Z",
    locationName: "County Emergency Services",
    locationArea: "Central County Area",
    city: "Concord",
    county: "Contra Costa",
    stateCode: "CA",
    organizerName: "County Animal Services",
    isFree: true,
    cost: "Free",
    registrationRequired: true,
    registrationLink: "https://example.org/register",
    verified: true,
    tags: ["free", "preparedness"],
  },
  {
    id: "event-3",
    slug: "shelter-adoption-day",
    title: "Shelter Adoption Day",
    description:
      "Meet adoption-ready pets and speak with shelter foster coordinators.",
    category: "adoption",
    eventDate: "2026-08-29T18:00:00.000Z",
    eventEndDate: "2026-08-29T22:00:00.000Z",
    locationName: "Happy Tails Animal Shelter",
    locationArea: "South County Area",
    city: "San Ramon",
    county: "Contra Costa",
    stateCode: "CA",
    organizerName: "Happy Tails Animal Shelter",
    isFree: true,
    cost: "Free",
    registrationRequired: false,
    verified: true,
    tags: ["adoption", "foster"],
  },
];

const RESOURCE_FALLBACK = [
  {
    id: "resource-1",
    slug: "contra-costa-pet-food-pantry",
    resourceType: "food_bank",
    name: "Contra Costa Pet Food Pantry",
    description:
      "Free dog and cat food for households working to keep pets healthy and at home.",
    organizationName: "Community Animal Support Network",
    nonprofitStatus: true,
    verified: true,
    location: {
      generalArea: "Central Contra Costa",
      city: "Concord",
      county: "Contra Costa",
      stateCode: "CA",
    },
    operations: {
      weekdayHours: "Tuesday and Thursday, 10:00 AM–2:00 PM",
      saturdayHours: "First Saturday monthly",
    },
    eligibility: {
      hasRequirements: false,
      requirementsDescription: "Open to anyone in need",
      requiresRegistration: false,
    },
    offerings: {
      petFood: true,
      supplies: ["basic supplies"],
      microchipping: false,
      veterinaryServices: false,
      boardingCrisis: false,
    },
    cost: {
      isFree: true,
      donationBased: false,
      slidingScale: false,
      costDescription: "Free",
    },
    capacity: "First come, first served",
    languagesServed: ["English", "Spanish"],
    accessibility: {
      wheelchairAccessible: true,
      parkingAvailable: true,
      publicTransitAccessible: true,
    },
    websiteUrl: "https://example.org",
  },
  {
    id: "resource-2",
    slug: "community-collar-leash",
    resourceType: "supply_program",
    name: "Community Collar & Leash Program",
    description:
      "Free collars, leashes, identification tags, and basic walking supplies.",
    organizationName: "Safe Walks Coalition",
    nonprofitStatus: true,
    verified: true,
    location: {
      generalArea: "West County",
      city: "Richmond",
      county: "Contra Costa",
      stateCode: "CA",
    },
    operations: { weekdayHours: "Monday–Friday, 9:00 AM–4:00 PM" },
    eligibility: {
      hasRequirements: false,
      requirementsDescription: "No proof of income required",
    },
    offerings: {
      petFood: false,
      supplies: ["leashes", "collars", "poop bags"],
      microchipping: false,
    },
    cost: { isFree: true, costDescription: "Free" },
    capacity: "While supplies last",
    languagesServed: ["English", "Spanish"],
    accessibility: { wheelchairAccessible: true, parkingAvailable: true },
    websiteUrl: "https://example.org",
  },
  {
    id: "resource-3",
    slug: "county-microchip-access",
    resourceType: "microchipping",
    name: "County Microchip Access Clinic",
    description:
      "Low-cost microchipping with registration help for dogs and cats.",
    organizationName: "County Animal Services",
    nonprofitStatus: true,
    verified: true,
    location: {
      generalArea: "Central County",
      city: "Martinez",
      county: "Contra Costa",
      stateCode: "CA",
    },
    operations: { weekdayHours: "Wednesday, 11:00 AM–3:00 PM" },
    eligibility: {
      hasRequirements: false,
      requirementsDescription: "County residents welcome",
    },
    offerings: { microchipping: true, veterinaryServices: true },
    cost: {
      isFree: false,
      slidingScale: true,
      costDescription: "$10 or fee waiver",
    },
    capacity: "Appointment recommended",
    languagesServed: ["English", "Spanish", "Tagalog"],
    accessibility: { wheelchairAccessible: true, parkingAvailable: true },
    websiteUrl: "https://example.org",
  },
];

const EVENT_LABELS = {
  adoption: "Adoption",
  spay_neuter: "Spay / Neuter",
  microchipping: "Microchipping",
  supply_drive: "Supply Drive",
  foster_volunteer: "Foster / Volunteer",
  preparedness: "Preparedness",
  training: "Free Training",
  vaccination: "Vaccination",
};
const RESOURCE_LABELS = {
  food_bank: "Food Banks",
  supply_program: "Supplies",
  supply_drive: "Supply Drives",
  donation_network: "Donation Networks",
  microchipping: "Microchipping",
  emergency_aid: "Emergency Aid",
  veterinary_care: "Veterinary Care",
};

function Icon({ name }) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    location: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    shield: (
      <>
        <path d="M12 3 20 6v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z" />
        <path d="m9 12 2 2 4-5" />
      </>
    ),
    heart: (
      <>
        <path d="M20.8 5.7a5.5 5.5 0 0 0-7.8 0L12 6.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.5a5.5 5.5 0 0 0 0-7.8Z" />
      </>
    ),
    megaphone: (
      <>
        <path d="m3 11 14-6v14L3 13v-2Z" />
        <path d="m7 14 1 6h4l-1-5" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    filter: (
      <>
        <path d="M4 5h16M7 12h10M10 19h4" />
      </>
    ),
  };
  return (
    <svg
      className="ui-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] || paths.heart}
    </svg>
  );
}

function useCommunityData(path, fallback, token) {
  const [items, setItems] = useState(fallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch(`${COMMUNITY_API}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Live community data is unavailable");
        const payload = await response.json();
        if (active)
          setItems(Array.isArray(payload) ? payload : payload.items || []);
      })
      .catch((caught) => {
        if (active) setError(caught.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path, token]);
  return { items, loading, error };
}

function VerifiedMark() {
  return (
    <span className="verified-mark">
      <Icon name="shield" />
      Verified by LOSTPETS
    </span>
  );
}

function LocalServices({ placement = "events_sidebar" }) {
  const [hidden, setHidden] = useState(
    () => localStorage.getItem("lp-hide-local-services") === "true",
  );
  const { items } = useCommunityData(
    `/community/ads?placement=${placement}`,
    [],
    null,
  );
  const campaign = items[0] || {
    id: "preview-ad",
    advertiserName: "North County Veterinary Hospital",
    headline: "Compassionate local veterinary care",
    body: "Wellness exams, vaccines, and preventive care for pets in our community.",
    localArea: "North County Area",
    landingUrl: "https://example.org",
  };
  if (hidden)
    return (
      <button
        className="show-services"
        onClick={() => {
          localStorage.removeItem("lp-hide-local-services");
          setHidden(false);
        }}
      >
        Show Local Pet Services
      </button>
    );
  const visit = async () => {
    if (campaign.id !== "preview-ad")
      await fetch(`${COMMUNITY_API}/community/ads/${campaign.id}/click`, {
        method: "POST",
      }).catch(() => {});
    window.open(campaign.landingUrl, "_blank", "noopener,noreferrer");
  };
  return (
    <aside className="local-services" aria-label="Local Pet Services">
      <div className="local-services-heading">
        <h2>Local Pet Services</h2>
        <button
          onClick={() => {
            localStorage.setItem("lp-hide-local-services", "true");
            setHidden(true);
          }}
        >
          Hide
        </button>
      </div>
      <article className="sponsor-unit">
        <small>SPONSORED</small>
        <div className="sponsor-mark">
          <Icon name="heart" />
        </div>
        <h3>{campaign.advertiserName}</h3>
        <b>{campaign.headline}</b>
        <p>{campaign.body}</p>
        <span>
          <Icon name="location" />
          {campaign.localArea}
        </span>
        <button onClick={visit}>Visit website</button>
      </article>
      <p className="sponsor-disclosure">
        Static local sponsorship supports LOSTPETS. It never uses case data or
        behavioral targeting.
      </p>
    </aside>
  );
}

export function DashboardCommunityTiles({ onNavigate }) {
  return (
    <section className="community-tiles" aria-label="Community support">
      <button onClick={() => onNavigate("Community Events")}>
        <Icon name="calendar" />
        <span>
          <b>Community Events</b>
          <small>
            Verified clinics, adoption days, supply drives, and workshops
          </small>
        </span>
        <Icon name="chevron" />
      </button>
      <button onClick={() => onNavigate("Pet Support Resources")}>
        <Icon name="heart" />
        <span>
          <b>Pet Support Resources</b>
          <small>
            Free and low-cost food, supplies, microchipping, and emergency help
          </small>
        </span>
        <Icon name="chevron" />
      </button>
    </section>
  );
}

function EventsCalendar({ events }) {
  const days = Array.from({ length: 35 }, (_, index) => index - 2);
  return (
    <div className="calendar-grid" aria-label="Monthly event calendar">
      <div className="calendar-weekdays">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <b key={day}>{day}</b>
        ))}
      </div>
      <div className="calendar-days">
        {days.map((day, index) => (
          <div key={index} className={day < 1 || day > 31 ? "outside" : ""}>
            <span>{day < 1 ? 31 + day : day > 31 ? day - 31 : day}</span>
            {events
              .filter(
                (event) =>
                  new Date(event.eventDate).getUTCDate() ===
                  (day < 1 ? 31 + day : day > 31 ? day - 31 : day),
              )
              .map((event) => (
                <button key={event.id}>{event.title}</button>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CommunityEvents({ token, user }) {
  const {
    items: events,
    loading,
    error,
  } = useCommunityData("/events", EVENT_FALLBACK, token);
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState(""),
    [area, setArea] = useState(""),
    [view, setView] = useState("list"),
    [selectedId, setSelectedId] = useState(null),
    [showSubmit, setShowSubmit] = useState(false);
  const filtered = useMemo(
    () =>
      events.filter(
        (event) =>
          (!query ||
            `${event.title} ${event.description} ${event.organizerName}`
              .toLowerCase()
              .includes(query.toLowerCase())) &&
          (!category || event.category === category) &&
          (!area || event.locationArea === area),
      ),
    [events, query, category, area],
  );
  const selected =
    filtered.find((event) => event.id === (selectedId || filtered[0]?.id)) ||
    filtered[0];
  const areas = [...new Set(events.map((event) => event.locationArea))];
  return (
    <section className="community-surface">
      <header className="community-page-head">
        <div>
          <h1>Community Events</h1>
          <p>
            Verified animal-welfare events from shelters, counties, nonprofits,
            and invited veterinary partners.
          </p>
        </div>
        <button
          className="community-primary"
          onClick={() =>
            user ? setShowSubmit(true) : (window.location.href = "/")
          }
        >
          <Icon name="calendar" />
          {user ? "Submit an event" : "Organization sign in"}
        </button>
      </header>
      <div className="community-columns">
        <main>
          <div className="community-toolbar">
            <label className="search-control">
              <Icon name="search" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search events"
                aria-label="Search events"
              />
            </label>
            <div className="view-switch" aria-label="Event view">
              <button
                className={view === "list" ? "active" : ""}
                onClick={() => setView("list")}
              >
                List
              </button>
              <button
                className={view === "calendar" ? "active" : ""}
                onClick={() => setView("calendar")}
              >
                Calendar
              </button>
            </div>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              aria-label="Event category"
            >
              <option value="">All categories</option>
              {Object.entries(EVENT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={area}
              onChange={(event) => setArea(event.target.value)}
              aria-label="Event area"
            >
              <option value="">All general areas</option>
              {areas.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
          {error && (
            <p className="community-notice">
              Showing reviewed launch examples while the community database
              connects.
            </p>
          )}
          {loading ? (
            <div className="community-loading">Loading verified events…</div>
          ) : view === "calendar" ? (
            <EventsCalendar events={filtered} />
          ) : (
            <div className="community-workspace">
              <div className="listing-rail">
                <h2>
                  Upcoming events <span>{filtered.length}</span>
                </h2>
                {filtered.map((event) => {
                  const date = new Date(event.eventDate);
                  return (
                    <button
                      key={event.id}
                      className={selected?.id === event.id ? "selected" : ""}
                      onClick={() => setSelectedId(event.id)}
                    >
                      <time>
                        <b>
                          {date
                            .toLocaleString("en", { month: "short" })
                            .toUpperCase()}
                        </b>
                        <strong>{date.getDate()}</strong>
                        <span>
                          {date
                            .toLocaleString("en", { weekday: "short" })
                            .toUpperCase()}
                        </span>
                      </time>
                      <span className="listing-copy">
                        <b>{event.title}</b>
                        <small>
                          {EVENT_LABELS[event.category]} · {event.locationArea}
                        </small>
                        <small>
                          {event.organizerName} · {event.cost}
                        </small>
                        <VerifiedMark />
                      </span>
                      <Icon name="chevron" />
                    </button>
                  );
                })}
              </div>
              {selected && <EventDetail event={selected} />}
            </div>
          )}
        </main>
        <LocalServices placement="events_sidebar" />
      </div>
      {showSubmit && (
        <EventSubmission
          token={token}
          user={user}
          onClose={() => setShowSubmit(false)}
        />
      )}
    </section>
  );
}

function EventDetail({ event }) {
  const start = new Date(event.eventDate),
    end = new Date(event.eventEndDate);
  return (
    <article className="community-detail">
      <VerifiedMark />
      <h2>{event.title}</h2>
      <p className="detail-lead">{event.description}</p>
      <dl>
        <div>
          <dt>Date</dt>
          <dd>
            {start.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>
            {start.toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
            –
            {end.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          </dd>
        </div>
        <div>
          <dt>General area</dt>
          <dd>
            {event.locationArea}
            <small>Exact pins are not published.</small>
          </dd>
        </div>
        <div>
          <dt>Organizer</dt>
          <dd>{event.organizerName}</dd>
        </div>
        <div>
          <dt>Cost</dt>
          <dd>{event.cost}</dd>
        </div>
        <div>
          <dt>Registration</dt>
          <dd>{event.registrationRequired ? "Required" : "Not required"}</dd>
        </div>
      </dl>
      {event.registrationLink && (
        <a
          className="community-action"
          href={event.registrationLink}
          target="_blank"
          rel="noreferrer"
        >
          Register with organizer
        </a>
      )}
      <button
        className="secondary-action"
        onClick={() => downloadCalendar(event)}
      >
        Add to calendar
      </button>
    </article>
  );
}

function downloadCalendar(event) {
  const value = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:${event.title}\nDTSTART:${String(event.eventDate).replace(/[-:]/g, "").replace(".000", "")}\nDTEND:${String(event.eventEndDate).replace(/[-:]/g, "").replace(".000", "")}\nLOCATION:${event.locationArea}\nDESCRIPTION:${event.description}\nEND:VEVENT\nEND:VCALENDAR`;
  const url = URL.createObjectURL(new Blob([value], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event.slug || "lostpets-event"}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

function EventSubmission({ token, user, onClose }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "microchipping",
    eventDate: "",
    eventEndDate: "",
    locationName: "",
    locationArea: "",
    addressStreet: "",
    city: "",
    county: "",
    stateCode: "CA",
    organizerName: "",
    organizerContact: "",
    eventUrl: "",
    isFree: true,
    cost: "Free",
    registrationRequired: false,
    registrationLink: "",
    tags: [],
  });
  const [status, setStatus] = useState("");
  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    try {
      setStatus("Submitting…");
      const response = await fetch(`${COMMUNITY_API}/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...form,
          eventDate: new Date(form.eventDate).toISOString(),
          eventEndDate: new Date(form.eventEndDate).toISOString(),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Submission failed");
      setStatus("Submitted for LOSTPETS verification.");
    } catch (caught) {
      setStatus(caught.message);
    }
  };
  return (
    <div
      className="community-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-submit-title"
    >
      <form onSubmit={submit}>
        <div className="modal-head">
          <div>
            <h2 id="event-submit-title">Submit a community event</h2>
            <p>
              Only official animal-welfare and community-service events are
              accepted.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="form-grid">
          <label>
            Event title
            <input
              required
              maxLength="100"
              value={form.title}
              onChange={(e) => update("title", e.target.value)}
            />
          </label>
          <label>
            Category
            <select
              value={form.category}
              onChange={(e) => update("category", e.target.value)}
            >
              {Object.entries(EVENT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="wide">
            Description
            <textarea
              required
              maxLength="500"
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
            />
          </label>
          <label>
            Starts
            <input
              required
              type="datetime-local"
              value={form.eventDate}
              onChange={(e) => update("eventDate", e.target.value)}
            />
          </label>
          <label>
            Ends
            <input
              required
              type="datetime-local"
              value={form.eventEndDate}
              onChange={(e) => update("eventEndDate", e.target.value)}
            />
          </label>
          {[
            ["locationName", "Venue or shelter"],
            ["locationArea", "General area"],
            ["city", "City"],
            ["county", "County"],
            ["organizerName", "Organizer"],
            ["organizerContact", "Organizer contact"],
          ].map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                required
                value={form[key]}
                onChange={(e) => update(key, e.target.value)}
              />
            </label>
          ))}
        </div>
        {status && <p className="form-status">{status}</p>}
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="community-primary">Submit for review</button>
        </div>
        <small>
          Submission identity: {user?.name || "Signed-in organization"}. Contact
          details remain encrypted and appear only on approved event pages.
        </small>
      </form>
    </div>
  );
}

export function PetResources({ token }) {
  const {
    items: resources,
    loading,
    error,
  } = useCommunityData("/resources", RESOURCE_FALLBACK, token);
  const [query, setQuery] = useState(""),
    [type, setType] = useState(""),
    [area, setArea] = useState(""),
    [selectedId, setSelectedId] = useState(null);
  const filtered = useMemo(
    () =>
      resources.filter(
        (resource) =>
          (!query ||
            `${resource.name} ${resource.description} ${resource.organizationName}`
              .toLowerCase()
              .includes(query.toLowerCase())) &&
          (!type || resource.resourceType === type) &&
          (!area || resource.location.generalArea === area),
      ),
    [resources, query, type, area],
  );
  const selected =
    filtered.find(
      (resource) => resource.id === (selectedId || filtered[0]?.id),
    ) || filtered[0];
  const areas = [
    ...new Set(resources.map((resource) => resource.location.generalArea)),
  ];
  return (
    <section className="community-surface">
      <header className="community-page-head">
        <div>
          <h1>Pet Support Resources</h1>
          <p>
            Free and low-cost pet food, supplies, microchipping, veterinary
            care, and emergency assistance—without stigma or commercial
            pressure.
          </p>
        </div>
        <button
          className="community-primary"
          onClick={() => document.getElementById("resource-search")?.focus()}
        >
          <Icon name="search" />
          Find help now
        </button>
      </header>
      <div className="community-columns">
        <main>
          <div className="community-toolbar resource-toolbar">
            <label className="search-control">
              <Icon name="search" />
              <input
                id="resource-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search resources"
                aria-label="Search resources"
              />
            </label>
            <select
              value={area}
              onChange={(event) => setArea(event.target.value)}
              aria-label="General area"
            >
              <option value="">All general areas</option>
              {areas.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
          <nav className="category-tabs" aria-label="Resource categories">
            <button
              className={!type ? "active" : ""}
              onClick={() => setType("")}
            >
              All help
            </button>
            {Object.entries(RESOURCE_LABELS).map(([value, label]) => (
              <button
                className={type === value ? "active" : ""}
                key={value}
                onClick={() => setType(value)}
              >
                {label}
              </button>
            ))}
          </nav>
          {error && (
            <p className="community-notice">
              Showing reviewed launch examples while the resource database
              connects.
            </p>
          )}
          {loading ? (
            <div className="community-loading">Loading verified resources…</div>
          ) : (
            <div className="community-workspace">
              <div className="listing-rail resource-rail">
                <h2>
                  Verified resources <span>{filtered.length}</span>
                </h2>
                {filtered.map((resource) => (
                  <button
                    key={resource.id}
                    className={selected?.id === resource.id ? "selected" : ""}
                    onClick={() => setSelectedId(resource.id)}
                  >
                    <span className="resource-symbol">
                      <Icon name="heart" />
                    </span>
                    <span className="listing-copy">
                      <b>{resource.name}</b>
                      <small>{resource.description}</small>
                      <small>
                        {resource.location.generalArea} ·{" "}
                        {resource.cost?.costDescription}
                      </small>
                      <VerifiedMark />
                    </span>
                    <Icon name="chevron" />
                  </button>
                ))}
              </div>
              {selected && <ResourceDetail resource={selected} />}
            </div>
          )}
        </main>
        <LocalServices placement="resources_sidebar" />
      </div>
    </section>
  );
}

function ResourceDetail({ resource }) {
  const offerings = Object.entries(resource.offerings || {})
    .filter(
      ([, value]) => value === true || (Array.isArray(value) && value.length),
    )
    .map(([key, value]) =>
      Array.isArray(value)
        ? value.join(", ")
        : key.replaceAll(/([A-Z])/g, " $1").replaceAll("_", " "),
    );
  return (
    <article className="community-detail resource-detail">
      <VerifiedMark />
      <h2>{resource.name}</h2>
      <p className="detail-lead">{resource.description}</p>
      <section>
        <h3>What they offer</h3>
        <ul className="check-list">
          {offerings.map((value) => (
            <li key={value}>✓ {value}</li>
          ))}
        </ul>
      </section>
      <dl>
        <div>
          <dt>Hours</dt>
          <dd>
            {resource.operations?.weekdayHours ||
              "Contact the organization for current hours"}
          </dd>
        </div>
        <div>
          <dt>Eligibility</dt>
          <dd>
            {resource.eligibility?.requirementsDescription ||
              "Contact the organization"}
            <small>
              {resource.eligibility?.requiresRegistration
                ? "Registration required"
                : "No advance registration listed"}
            </small>
          </dd>
        </div>
        <div>
          <dt>Cost</dt>
          <dd>{resource.cost?.costDescription || "Contact for details"}</dd>
        </div>
        <div>
          <dt>Languages</dt>
          <dd>
            {resource.languagesServed?.join(", ") || "Ask the organization"}
          </dd>
        </div>
        <div>
          <dt>Accessibility</dt>
          <dd>
            {resource.accessibility?.wheelchairAccessible
              ? "Wheelchair accessible"
              : "Accessibility details available by contact"}
          </dd>
        </div>
        <div>
          <dt>General area</dt>
          <dd>
            {resource.location.generalArea}
            <small>No precise location pin is published.</small>
          </dd>
        </div>
      </dl>
      <div className="contact-actions">
        {resource.contact?.phone && (
          <a href={`tel:${resource.contact.phone}`}>Call now</a>
        )}
        {resource.contact?.email && (
          <a href={`mailto:${resource.contact.email}`}>Email</a>
        )}
        {resource.websiteUrl && (
          <a href={resource.websiteUrl} target="_blank" rel="noreferrer">
            Visit website
          </a>
        )}
      </div>
    </article>
  );
}

export function CommunityOperations({ token }) {
  const [tab, setTab] = useState("events"),
    [items, setItems] = useState([]),
    [selectedId, setSelectedId] = useState(null),
    [status, setStatus] = useState(""),
    [notes, setNotes] = useState("Verification complete.");
  const endpoint = {
    events: "/admin/events/pending",
    resources: "/admin/resources/pending",
    organizations: "/admin/organizations/pending",
    campaigns: "/admin/advertisers",
  }[tab];
  useEffect(() => {
    fetch(`${COMMUNITY_API}${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Admin queue unavailable");
        return response.json();
      })
      .then((payload) => setItems(payload))
      .catch(() =>
        setItems(
          tab === "events"
            ? EVENT_FALLBACK.map((value) => ({ ...value, status: "pending" }))
            : tab === "resources"
              ? RESOURCE_FALLBACK.map((value) => ({
                  ...value,
                  status: "pending_verification",
                }))
              : [],
        ),
      );
  }, [endpoint, tab, token]);
  const selected =
    items.find((item) => item.id === (selectedId || items[0]?.id)) || items[0];
  const decide = async (decision) => {
    if (!selected) return;
    setStatus("Saving decision…");
    const route =
      tab === "events"
        ? `/admin/events/${selected.id}/approve`
        : tab === "resources"
          ? `/admin/resources/${selected.id}/verify`
          : tab === "organizations"
            ? `/admin/organizations/${selected.id}/review`
            : `/admin/advertisers/${selected.id}/review`;
    try {
      const response = await fetch(`${COMMUNITY_API}${route}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ decision, notes }),
      });
      if (!response.ok) throw new Error("Decision could not be saved");
      setItems((current) => current.filter((item) => item.id !== selected.id));
      setSelectedId(null);
      setStatus("Decision saved to the moderation audit.");
    } catch (caught) {
      setStatus(caught.message);
    }
  };
  return (
    <section className="community-surface operations-surface">
      <header className="community-page-head">
        <div>
          <h1>Community Operations</h1>
          <p>
            Verify public-service listings and enforce the LOSTPETS
            local-services standard.
          </p>
        </div>
        <button className="secondary-action">Export queue</button>
      </header>
      <nav className="operations-tabs">
        {[
          ["events", "Events"],
          ["resources", "Resources"],
          ["organizations", "Organizations"],
          ["campaigns", "Local Services"],
        ].map(([value, label]) => (
          <button
            key={value}
            className={tab === value ? "active" : ""}
            onClick={() => {
              setTab(value);
              setSelectedId(null);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="operations-layout">
        <div className="operations-queue">
          <div className="queue-toolbar">
            <label className="search-control">
              <Icon name="search" />
              <input
                placeholder={`Search ${tab}`}
                aria-label={`Search ${tab}`}
              />
            </label>
            <span>{items.length} pending</span>
          </div>
          {items.map((item) => (
            <button
              key={item.id}
              className={selected?.id === item.id ? "selected" : ""}
              onClick={() => setSelectedId(item.id)}
            >
              <span className="queue-icon">
                <Icon
                  name={
                    tab === "campaigns"
                      ? "megaphone"
                      : tab === "events"
                        ? "calendar"
                        : "heart"
                  }
                />
              </span>
              <span>
                <b>{item.title || item.name || item.advertiserName}</b>
                <small>
                  {item.organizerName ||
                    item.organizationName ||
                    item.localArea}
                </small>
              </span>
              <em>{item.status}</em>
              <Icon name="chevron" />
            </button>
          ))}
        </div>
        <article className="operations-detail">
          {selected ? (
            <>
              <div className="operations-title">
                <div>
                  <h2>
                    {selected.title || selected.name || selected.advertiserName}
                  </h2>
                  <p>
                    by{" "}
                    {selected.organizerName ||
                      selected.organizationName ||
                      selected.localArea}
                  </p>
                </div>
                <span>{selected.status}</span>
              </div>
              <div className="verification-grid">
                <section>
                  <h3>Verification checklist</h3>
                  {[
                    "Organization verified",
                    "Website active and valid",
                    "Contact information confirmed",
                    "Location is general-area only",
                    "Description matches actual offering",
                    "No commercial upsell",
                  ].map((label) => (
                    <label key={label}>
                      <input type="checkbox" defaultChecked /> {label}
                    </label>
                  ))}
                </section>
                <section>
                  <h3>Mission alignment</h3>
                  {[
                    "Supports animal welfare",
                    "Clear community benefit",
                    "No case-data connection",
                    "No behavioral tracking",
                    "Accessible public details",
                    "Transparent cost",
                  ].map((label) => (
                    <label key={label}>
                      <input type="checkbox" defaultChecked /> {label}
                    </label>
                  ))}
                </section>
              </div>
              <label className="admin-notes">
                Admin notes
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </label>
              {status && <p className="form-status">{status}</p>}
              <div className="review-actions">
                <button onClick={() => decide("approved")}>Approve</button>
                <button onClick={() => decide("needs_changes")}>
                  Request changes
                </button>
                <button onClick={() => decide("rejected")}>Reject</button>
              </div>
            </>
          ) : (
            <div className="operations-empty">
              <Icon name="shield" />
              <h2>Queue clear</h2>
              <p>No submissions require review in this category.</p>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
