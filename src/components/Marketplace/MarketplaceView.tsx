import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ImagePlus,
  Lock,
  LogIn,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  ContactPolicy,
  ItemCondition,
  Language,
  ListingContactAccess,
  ListingPrivateContact,
  ListingStatus,
  ListingType,
  MarketCategory,
  MarketListing,
  PricePeriod,
} from '../../types';
import { db } from '../../services/firebase';
import { handleFirestoreError, OperationType } from '../../services/firestoreErrors';

interface MarketplaceViewProps {
  language: Language;
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
}

const MARKET_CATEGORIES: Array<{ id: MarketCategory; label: string; labelBn: string }> = [
  { id: 'room_housing', label: 'Room / Bedspace Rent', labelBn: 'রুম / সিট ভাড়া' },
  { id: 'electronics', label: 'Mobile & Electronics', labelBn: 'মোবাইল ও ইলেকট্রনিক্স' },
  { id: 'furniture', label: 'Furniture & Mattress', labelBn: 'ফার্নিচার ও বিছানা' },
  { id: 'kitchen', label: 'Kitchen & Cooker', labelBn: 'রান্নার সরঞ্জাম ও চুলা' },
  { id: 'bicycle_mobility', label: 'Bicycle & Mobility', labelBn: 'সাইকেল ও যাতায়াত' },
  { id: 'clothing_ppe', label: 'Clothing & Safety PPE', labelBn: 'পোশাক ও সেফটি জুতা' },
  { id: 'daily_essentials', label: 'Daily Household Items', labelBn: 'দৈনন্দিন ব্যবহার্য জিনিস' },
  { id: 'other', label: 'Other Items', labelBn: 'অন্যান্য জিনিস' },
];

const CONDITION_LABELS: Record<ItemCondition, string> = {
  new: 'Brand New',
  like_new: 'Like New',
  good: 'Good Used',
  fair: 'Fair Used',
  na: 'N/A (Housing / Wanted)',
};

const PERIOD_LABELS: Record<PricePeriod, string> = {
  fixed: '',
  per_month: '/ month',
  per_week: '/ week',
  per_day: '/ day',
};

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 900;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unsupported.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        if (compressed.length > 240000) {
          resolve(canvas.toDataURL('image/jpeg', 0.5));
        } else {
          resolve(compressed);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface ListingCardProps {
  listing: MarketListing;
  language: Language;
  user: User | null;
  onSignIn: () => Promise<void>;
  onUpdateStatus: (listing: MarketListing, nextStatus: ListingStatus) => Promise<void>;
  onDeleteListing: (listingId: string) => Promise<void>;
}

const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  language,
  user,
  onSignIn,
  onUpdateStatus,
  onDeleteListing,
}) => {
  const isOwner = Boolean(user && user.uid === listing.ownerId);

  const [myAccess, setMyAccess] = useState<ListingContactAccess | null>(null);
  const [ownerRequests, setOwnerRequests] = useState<ListingContactAccess[]>([]);
  const [privateContact, setPrivateContact] = useState<ListingPrivateContact | null>(null);
  const [showContactPanel, setShowContactPanel] = useState(false);

  const [agreedTerms, setAgreedTerms] = useState(false);
  const [requestNote, setRequestNote] = useState('');
  const [workingAccess, setWorkingAccess] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  // Listen to viewer's own access record when signed in
  useEffect(() => {
    if (!user || isOwner) {
      setMyAccess(null);
      return;
    }
    const accessPath = `listings/${listing.id}/contactAccess/${user.uid}`;
    const unsub = onSnapshot(
      doc(db, 'listings', listing.id, 'contactAccess', user.uid),
      (snap) => {
        if (!snap.exists()) {
          setMyAccess(null);
        } else {
          const d = snap.data();
          setMyAccess({
            id: snap.id,
            listingId: String(d.listingId || listing.id),
            listingOwnerId: String(d.listingOwnerId || listing.ownerId),
            requesterId: String(d.requesterId || user.uid),
            requesterName: String(d.requesterName || 'Member'),
            acceptedTerms: Boolean(d.acceptedTerms),
            note: d.note ? String(d.note) : undefined,
            status: d.status,
            createdAtMs: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
            updatedAtMs: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : Date.now(),
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, accessPath);
      }
    );
    return () => unsub();
  }, [listing.id, listing.ownerId, user, isOwner]);

  // Listen to incoming contact requests if current user owns this listing
  useEffect(() => {
    if (!user || !isOwner || !showContactPanel) return;
    const reqPath = `listings/${listing.id}/contactAccess`;
    const unsub = onSnapshot(
      collection(db, 'listings', listing.id, 'contactAccess'),
      (snap) => {
        const list: ListingContactAccess[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            listingId: String(d.listingId || listing.id),
            listingOwnerId: String(d.listingOwnerId || listing.ownerId),
            requesterId: String(d.requesterId || docSnap.id),
            requesterName: String(d.requesterName || 'Member'),
            acceptedTerms: Boolean(d.acceptedTerms),
            note: d.note ? String(d.note) : undefined,
            status: d.status,
            createdAtMs: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
            updatedAtMs: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : Date.now(),
          };
        });
        setOwnerRequests(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, reqPath);
      }
    );
    return () => unsub();
  }, [listing.id, listing.ownerId, user, isOwner, showContactPanel]);

  const canReadPrivateContact =
    Boolean(user) &&
    (isOwner ||
      (listing.status !== 'closed' &&
        listing.contactPolicy !== 'hidden' &&
        myAccess?.acceptedTerms === true &&
        myAccess?.status === 'approved'));

  // Fetch isolated PII contact doc once authorized
  useEffect(() => {
    if (!showContactPanel || !canReadPrivateContact) {
      return;
    }
    let cancelled = false;
    const contactPath = `listings/${listing.id}/private/contact`;
    getDoc(doc(db, 'listings', listing.id, 'private', 'contact'))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const d = snap.data();
          setPrivateContact({
            ownerId: String(d.ownerId || listing.ownerId),
            phone: d.phone ? String(d.phone) : undefined,
            whatsapp: d.whatsapp ? String(d.whatsapp) : undefined,
            email: d.email ? String(d.email) : undefined,
            preferredTime: d.preferredTime ? String(d.preferredTime) : undefined,
            pickupNote: d.pickupNote ? String(d.pickupNote) : undefined,
          });
        } else {
          setPrivateContact(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.GET, contactPath);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [showContactPanel, canReadPrivateContact, listing.id, listing.ownerId]);

  const handleRequestOrUnlockContact = async () => {
    if (!user) {
      await onSignIn();
      return;
    }
    if (!agreedTerms) return;

    setWorkingAccess(true);
    const accessPath = `listings/${listing.id}/contactAccess/${user.uid}`;
    const targetStatus =
      listing.contactPolicy === 'signed_in_terms' ? 'approved' : 'pending';
    try {
      await setDoc(doc(db, 'listings', listing.id, 'contactAccess', user.uid), {
        listingId: listing.id,
        listingOwnerId: listing.ownerId,
        requesterId: user.uid,
        requesterName: (user.displayName || 'WorkerHub Member').slice(0, 100),
        acceptedTerms: true,
        ...(requestNote.trim() ? { note: requestNote.trim().slice(0, 300) } : {}),
        status: targetStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, accessPath);
    } finally {
      setWorkingAccess(false);
    }
  };

  const handleOwnerDecision = async (
    requesterId: string,
    decision: 'approved' | 'declined'
  ) => {
    const accessPath = `listings/${listing.id}/contactAccess/${requesterId}`;
    try {
      await updateDoc(doc(db, 'listings', listing.id, 'contactAccess', requesterId), {
        status: decision,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, accessPath);
    }
  };

  const catMeta = MARKET_CATEGORIES.find((c) => c.id === listing.category);
  const typeLabel =
    listing.listingType === 'sell'
      ? language === 'bn'
        ? 'বিক্রি (Sell)'
        : 'For Sale'
      : listing.listingType === 'buy'
        ? language === 'bn'
          ? 'কিনতে চাই (Buy)'
          : 'Wanted / Buy'
        : language === 'bn'
          ? 'ভাড়া (Rent)'
          : 'For Rent';

  const statusText =
    listing.status === 'available'
      ? language === 'bn'
        ? 'উপলব্ধ'
        : 'Available'
      : listing.status === 'reserved'
        ? language === 'bn'
          ? 'বুকড (Reserved)'
          : 'Reserved'
        : language === 'bn'
          ? 'বন্ধ (Closed)'
          : 'Closed';

  return (
    <article className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between">
      <div>
        {listing.imageDataUrl && (
          <div className="h-44 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden border-b border-slate-100 dark:border-slate-800">
            <img
              src={listing.imageDataUrl}
              alt={listing.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-4 sm:p-5 space-y-2.5">
          {/* Unboxed clean metadata row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 flex-wrap">
              <span>{typeLabel}</span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="text-slate-600 dark:text-slate-400 font-medium">
                {catMeta ? (language === 'bn' ? catMeta.labelBn : catMeta.label) : listing.category}
              </span>
            </div>

            <span
              className={`text-xs font-bold ${
                listing.status === 'available'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : listing.status === 'reserved'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-400'
              }`}
            >
              {statusText}
            </span>
          </div>

          {/* Title & Price */}
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
              {listing.title}
            </h3>
            <div className="text-right shrink-0">
              <span className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                ${Number(listing.price).toFixed(0)}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                SGD {PERIOD_LABELS[listing.pricePeriod]}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
            {listing.description}
          </p>

          {/* Details Metadata */}
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center flex-wrap gap-x-2 gap-y-1 pt-1">
            <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 font-medium">
              <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              {listing.location}
            </span>
            <span aria-hidden="true">·</span>
            <span>{CONDITION_LABELS[listing.condition]}</span>
            {listing.negotiable && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Negotiable
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>By {listing.ownerName}</span>
          </div>
        </div>
      </div>

      {/* Footer Actions & Conditional Contact Drawer */}
      <div className="p-4 sm:px-5 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowContactPanel(!showContactPanel)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold hover:opacity-90 transition-opacity"
          >
            {canReadPrivateContact ? (
              <Unlock className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
            )}
            <span>
              {showContactPanel
                ? language === 'bn'
                  ? 'যোগাযোগের তথ্য লুকান'
                  : 'Hide Contact Section'
                : isOwner
                  ? language === 'bn'
                    ? 'যোগাযোগ ও অনুরোধ দেখুন'
                    : 'Contact & Requests'
                  : language === 'bn'
                    ? 'শর্ত সাপেক্ষে যোগাযোগ দেখুন'
                    : 'Contact Details (Conditional)'}
            </span>
          </button>

          {isOwner && (
            <div className="flex items-center gap-1.5">
              {listing.status !== 'closed' && (
                <select
                  value={listing.status}
                  onChange={(e) => onUpdateStatus(listing, e.target.value as ListingStatus)}
                  aria-label="Listing availability status"
                  className="px-2 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                >
                  <option value="available">Available</option>
                  <option value="reserved">Reserved</option>
                  <option value="closed">Sold / Closed (Lock)</option>
                </select>
              )}
              <button
                type="button"
                onClick={() => onDeleteListing(listing.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-900"
                title="Delete listing"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Conditional Contact Access Panel (NO chat) */}
        {showContactPanel && (
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {listing.listingType === 'buy'
                    ? "Buyer's Contact Conditions"
                    : "Seller's Contact Conditions"}
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  {listing.contactConditions}
                </p>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Policy:{' '}
                  {listing.contactPolicy === 'signed_in_terms'
                    ? 'Unlock after signing in & accepting conditions'
                    : listing.contactPolicy === 'owner_approval'
                      ? 'Owner must approve your contact request first'
                      : 'Contact hidden by poster'}
                </div>
              </div>
            </div>

            {listing.status === 'closed' && !isOwner ? (
              <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                This listing is closed. Contact details are no longer shared.
              </div>
            ) : listing.contactPolicy === 'hidden' && !isOwner ? (
              <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                The poster chose not to reveal direct phone or email details.
              </div>
            ) : canReadPrivateContact ? (
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Unlocked Contact Details</span>
                </div>

                {privateContact ? (
                  <div className="space-y-1.5 text-slate-800 dark:text-slate-200">
                    {privateContact.phone && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular-nums font-semibold">
                          Phone: {privateContact.phone}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`tel:${privateContact.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                          >
                            <Phone className="w-3 h-3" />
                            Call
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(privateContact.phone || '');
                              setCopiedPhone(true);
                              setTimeout(() => setCopiedPhone(false), 1500);
                            }}
                            className="p-1 rounded-lg border border-slate-200 dark:border-slate-700"
                            title="Copy phone"
                          >
                            {copiedPhone ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                    {privateContact.whatsapp && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular-nums font-semibold">
                          WhatsApp: {privateContact.whatsapp}
                        </span>
                        <a
                          href={`https://wa.me/${privateContact.whatsapp.replace(/[^\d]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-bold"
                        >
                          Open WhatsApp
                        </a>
                      </div>
                    )}
                    {privateContact.email && (
                      <div>
                        Email: <span className="font-semibold">{privateContact.email}</span>
                      </div>
                    )}
                    {privateContact.preferredTime && (
                      <div className="text-slate-600 dark:text-slate-400">
                        Best Time: {privateContact.preferredTime}
                      </div>
                    )}
                    {privateContact.pickupNote && (
                      <div className="text-slate-600 dark:text-slate-400">
                        Meetup Note: {privateContact.pickupNote}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-500 dark:text-slate-400">
                    No phone or email was provided by the poster.
                  </p>
                )}
              </div>
            ) : !user ? (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full py-2.5 px-3 rounded-xl bg-amber-500 text-slate-950 font-bold inline-flex items-center justify-center gap-1.5"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google to view contact conditions</span>
              </button>
            ) : myAccess?.status === 'pending' ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  Request sent! Waiting for {listing.ownerName} to approve sharing their contact details.
                </span>
              </div>
            ) : myAccess?.status === 'declined' ? (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200">
                The poster declined contact access for this listing.
              </div>
            ) : (
              <div className="space-y-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-amber-500 focus:ring-amber-500"
                  />
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    I agree to follow the {listing.listingType === 'buy' ? 'buyer' : 'seller'}&apos;s conditions above (serious inquiry, honest meetup, no spam).
                  </span>
                </label>

                {listing.contactPolicy === 'owner_approval' && (
                  <input
                    type="text"
                    maxLength={300}
                    value={requestNote}
                    onChange={(e) => setRequestNote(e.target.value)}
                    placeholder="Short meetup / pickup note for owner (optional)..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                )}

                <button
                  type="button"
                  disabled={!agreedTerms || workingAccess}
                  onClick={handleRequestOrUnlockContact}
                  className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-bold"
                >
                  {workingAccess
                    ? 'Processing...'
                    : listing.contactPolicy === 'signed_in_terms'
                      ? 'Accept Conditions & Show Contact'
                      : 'Agree & Request Contact Permission'}
                </button>
              </div>
            )}

            {/* Owner Incoming Contact Requests Queue */}
            {isOwner && listing.contactPolicy === 'owner_approval' && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">
                  Contact Permission Requests ({ownerRequests.length})
                </div>
                {ownerRequests.length === 0 ? (
                  <p className="text-slate-500 dark:text-slate-400">
                    No contact requests yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {ownerRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 flex-wrap"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {req.requesterName}
                          </div>
                          {req.note && (
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              &ldquo;{req.note}&rdquo;
                            </div>
                          )}
                          <div className="text-[11px] text-slate-500">
                            Status: <span className="font-semibold">{req.status}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {req.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleOwnerDecision(req.requesterId, 'approved')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              Allow Contact
                            </button>
                          )}
                          {req.status !== 'declined' && (
                            <button
                              type="button"
                              onClick={() => handleOwnerDecision(req.requesterId, 'declined')}
                              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-semibold"
                            >
                              Decline
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  language,
  user,
  authReady,
  onSignIn,
}) => {
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState<'all' | ListingType>('all');
  const [catFilter, setCatFilter] = useState<'all' | MarketCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Composer Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [listingType, setListingType] = useState<ListingType>('sell');
  const [category, setCategory] = useState<MarketCategory>('daily_essentials');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [pricePeriod, setPricePeriod] = useState<PricePeriod>('fixed');
  const [negotiable, setNegotiable] = useState(true);
  const [condition, setCondition] = useState<ItemCondition>('good');
  const [location, setLocation] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [contactPolicy, setContactPolicy] = useState<ContactPolicy>('signed_in_terms');
  const [contactConditions, setContactConditions] = useState(
    'Serious inquiries only · Self-collect or meet near MRT · Cash or PayNow on inspection'
  );
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [preferredTime, setPreferredTime] = useState('After 7:00 PM / Sunday');
  const [pickupNote, setPickupNote] = useState('');
  const [savingListing, setSavingListing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'listings'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: MarketListing[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            ownerName: String(data.ownerName || 'Member'),
            listingType: data.listingType as ListingType,
            category: data.category as MarketCategory,
            title: String(data.title || ''),
            description: String(data.description || ''),
            price: Number(data.price || 0),
            pricePeriod: (data.pricePeriod || 'fixed') as PricePeriod,
            negotiable: Boolean(data.negotiable),
            condition: (data.condition || 'good') as ItemCondition,
            location: String(data.location || ''),
            status: (data.status || 'available') as ListingStatus,
            contactPolicy: (data.contactPolicy || 'signed_in_terms') as ContactPolicy,
            contactConditions: String(data.contactConditions || ''),
            imageDataUrl: data.imageDataUrl ? String(data.imageDataUrl) : undefined,
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            updatedAtMs: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now(),
          };
        });
        setListings(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'listings');
      }
    );
    return () => unsub();
  }, []);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((item) => {
      if (typeFilter !== 'all' && item.listingType !== typeFilter) return false;
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [listings, typeFilter, catFilter, searchQuery]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setImageDataUrl(dataUrl);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await onSignIn();
      return;
    }

    const cleanTitle = title.trim().slice(0, 140);
    const cleanDesc = description.trim().slice(0, 2500);
    const cleanLoc = location.trim().slice(0, 120);
    const cleanCond = contactConditions.trim().slice(0, 400);
    const numPrice = Math.max(0, parseFloat(price) || 0);

    if (cleanTitle.length < 2 || cleanDesc.length < 4 || cleanLoc.length < 2 || cleanCond.length < 4) {
      setFormError('Please fill in Title, Description, Location/MRT, and Contact Conditions.');
      return;
    }
    if (contactPolicy !== 'hidden' && !phone.trim() && !whatsapp.trim() && !email.trim()) {
      setFormError('Please enter at least one Phone, WhatsApp, or Email contact (or choose Hidden).');
      return;
    }

    setFormError(null);
    setSavingListing(true);

    const listingRef = doc(collection(db, 'listings'));
    const privateContactRef = doc(db, 'listings', listingRef.id, 'private', 'contact');
    const batch = writeBatch(db);

    batch.set(listingRef, {
      ownerId: user.uid,
      ownerName: (user.displayName || 'WorkerHub Member').slice(0, 100),
      listingType,
      category,
      title: cleanTitle,
      description: cleanDesc,
      price: numPrice,
      pricePeriod,
      negotiable,
      condition,
      location: cleanLoc,
      status: 'available',
      contactPolicy,
      contactConditions: cleanCond,
      ...(imageDataUrl ? { imageDataUrl } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(privateContactRef, {
      ownerId: user.uid,
      ...(phone.trim() ? { phone: phone.trim().slice(0, 32) } : {}),
      ...(whatsapp.trim() ? { whatsapp: whatsapp.trim().slice(0, 32) } : {}),
      ...(email.trim() ? { email: email.trim().slice(0, 160) } : {}),
      ...(preferredTime.trim() ? { preferredTime: preferredTime.trim().slice(0, 120) } : {}),
      ...(pickupNote.trim() ? { pickupNote: pickupNote.trim().slice(0, 300) } : {}),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setTitle('');
      setDescription('');
      setPrice('');
      setLocation('');
      setImageDataUrl('');
      setPhone('');
      setWhatsapp('');
      setEmail('');
      setPickupNote('');
      setShowCreateModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `listings/${listingRef.id}`);
    } finally {
      setSavingListing(false);
    }
  };

  const handleUpdateStatus = async (listing: MarketListing, nextStatus: ListingStatus) => {
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    try {
      await deleteDoc(doc(db, 'listings', listingId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${listingId}`);
    }
  };

  return (
    <div className="space-y-5 pb-24 max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <ShoppingBag className="w-6 h-6 text-amber-500 shrink-0" />
            <span>
              {language === 'bn'
                ? 'কেনাবেচা ও ভাড়া মার্কেটপ্লেস'
                : 'Buy, Sell & Rent Marketplace'}
            </span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {language === 'bn'
              ? 'দৈনন্দিন ব্যবহারের জিনিস, মোবাইল, সাইকেল বা রুম ভাড়া—কোনো চ্যাট নয়, শর্ত মেনে সরাসরি যোগাযোগ।'
              : 'Household essentials, bikes, phones, tools, and room rentals with condition-protected contact sharing.'}
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold shadow-xs whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{language === 'bn' ? 'নতুন বিজ্ঞাপন দিন' : 'Post Ad (Buy/Sell/Rent)'}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!authReady}
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold shadow-xs whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {language === 'bn' ? 'বিজ্ঞাপন দিতে Google লগইন করুন' : 'Sign in with Google to Post Ad'}
            </span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'bn'
                  ? 'জিনিস, রুম বা এলাকা/MRT খুঁজুন...'
                  : 'Search items, rooms, or MRT area...'
              }
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'sell', label: 'Sell' },
                { id: 'buy', label: 'Buy' },
                { id: 'rent', label: 'Rent' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  typeFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="md:col-span-3">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'all' | MarketCategory)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value="all">All Categories</option>
              {MARKET_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {language === 'bn' ? c.labelBn : c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Create Listing Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateListing}
            className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {language === 'bn'
                  ? 'নতুন বিজ্ঞাপন দিন (Buy / Sell / Rent)'
                  : 'Create Buy / Sell / Rent Listing'}
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Listing Type
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  {(['sell', 'buy', 'rent'] as const).map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      onClick={() => {
                        setListingType(tp);
                        if (tp === 'rent' && pricePeriod === 'fixed') {
                          setPricePeriod('per_month');
                        }
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-lg capitalize ${
                        listingType === tp
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {tp}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MarketCategory)}
                  className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  {MARKET_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {language === 'bn' ? c.labelBn : c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Item / Housing Title
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Rice Cooker + Kettle, Foldable Bicycle, or Bedspace near Boon Lay"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Price (SGD)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 45"
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Price Basis
                </label>
                <select
                  value={pricePeriod}
                  onChange={(e) => setPricePeriod(e.target.value as PricePeriod)}
                  className="w-full px-2.5 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="fixed">Total / Fixed</option>
                  <option value="per_month">Per Month</option>
                  <option value="per_week">Per Week</option>
                  <option value="per_day">Per Day</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Condition
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ItemCondition)}
                  className="w-full px-2.5 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="new">Brand New</option>
                  <option value="like_new">Like New</option>
                  <option value="good">Good Used</option>
                  <option value="fair">Fair Used</option>
                  <option value="na">N/A (Housing / Buy)</option>
                </select>
              </div>

              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={negotiable}
                    onChange={(e) => setNegotiable(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-500"
                  />
                  <span>Negotiable</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Location / MRT / Dormitory
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Jurong East MRT / Tuas South Dorm"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Optional Photo
                </label>
                <label className="flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-semibold rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 cursor-pointer hover:border-amber-500">
                  <ImagePlus className="w-4 h-4 text-amber-500" />
                  <span>{imageDataUrl ? 'Photo Attached (Replace)' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                required
                minLength={4}
                maxLength={2500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe brand, size, defects if any, room rules, or exact item needed..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            {/* Contact Conditions & Protected Contact Fields */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-500" />
                <span>Conditional Contact Details (Protected — No Chat)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Who Can See Your Contact Details?
                  </label>
                  <select
                    value={contactPolicy}
                    onChange={(e) => setContactPolicy(e.target.value as ContactPolicy)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="signed_in_terms">
                      Signed-in members after accepting conditions
                    </option>
                    <option value="owner_approval">
                      Only after I manually approve each request
                    </option>
                    <option value="hidden">Keep contact details hidden</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Best Time to Call / Meet
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    placeholder="e.g. Weekdays after 7 PM, Sunday anytime"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Conditions Viewer Must Accept Before Viewing Contact
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={400}
                  value={contactConditions}
                  onChange={(e) => setContactConditions(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              {contactPolicy !== 'hidden' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    maxLength={32}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="SG Phone (+65 ...)"
                    className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    maxLength={32}
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="WhatsApp (+65 ...)"
                    className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                  <input
                    type="email"
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email (optional)"
                    className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              )}

              <input
                type="text"
                maxLength={300}
                value={pickupNote}
                onChange={(e) => setPickupNote(e.target.value)}
                placeholder="Private pickup landmark / Dorm block (only visible after contact unlock)"
                className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingListing}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-bold"
              >
                {savingListing ? 'Publishing...' : 'Publish Listing'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {language === 'bn' ? 'কোনো বিজ্ঞাপন পাওয়া যায়নি' : 'No listings found'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {language === 'bn'
              ? 'দৈনন্দিন ব্যবহারের জিনিস, সাইকেল, মোবাইল বা রুম ভাড়ার বিজ্ঞাপন দিন।'
              : 'Post household goods, bikes, electronics, safety gear, or room rentals for the Singapore community.'}
          </p>
          <button
            type="button"
            onClick={user ? () => setShowCreateModal(true) : onSignIn}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>{user ? 'Post First Listing' : 'Sign in with Google to Post'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
          {filteredListings.map((item) => (
            <ListingCard
              key={item.id}
              listing={item}
              language={language}
              user={user}
              onSignIn={onSignIn}
              onUpdateStatus={handleUpdateStatus}
              onDeleteListing={handleDeleteListing}
            />
          ))}
        </div>
      )}
    </div>
  );
};
