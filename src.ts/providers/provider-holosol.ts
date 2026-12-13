/**
 *  [[HolosolJsonRpcProvider]] connects to the Holosol x402 v2 SuperRPC
 *  gateway (``https://holosol.xyz``) across all 13 supported EVM chains
 *  with automatic HTTP ``402 PAYMENT-REQUIRED`` negotiation, reusable
 *  session tokens, and Zero-SDK ``/s/{token}/evm/{chain}`` URLs.
 *
 *  **Supported EVM Chains (13)**
 *
 *  - Ethereum (``ethereum``, ``mainnet``, ``1``)
 *  - Base (``base``, ``8453``)
 *  - Arbitrum One (``arbitrum``, ``42161``)
 *  - OP Mainnet (``optimism``, ``10``)
 *  - Polygon PoS (``polygon``, ``matic``, ``137``)
 *  - Avalanche C-Chain (``avalanche``, ``43114``)
 *  - BNB Chain (``bnb``, ``56``)
 *  - Monad (``monad``, ``143``)
 *  - Sei EVM (``sei``, ``1329``)
 *  - X Layer (``xlayer``, ``196``)
 *  - HyperEVM (``hyperevm``, ``999``)
 *  - Elysium (``elysium``, ``99901``)
 *  - Robinhood Chain (``robinhood``, ``4663``)
 *
 *  @_subsection: api/providers/thirdparty:Holosol  [providers-holosol]
 */

import {
    assertArgument,
    decodeBase64,
    defineProperties,
    encodeBase64,
    FetchRequest,
    toUtf8Bytes,
    toUtf8String,
} from "../utils/index.js";

import { Network } from "./network.js";
import { JsonRpcProvider } from "./provider-jsonrpc.js";

import type {
    FetchCancelSignal,
    FetchGetUrlFunc,
    GetUrlResponse,
} from "../utils/index.js";
import type { AbstractProvider } from "./abstract-provider.js";
import type { Networkish } from "./network.js";
import type { JsonRpcApiProviderOptions } from "./provider-jsonrpc.js";


export const HOLOSOL_EVM_BASE_URL = "https://holosol.xyz";
export const HOLOSOL_X402_VERSION = 2;
export const HOLOSOL_PAYMENT_REQUIRED_HEADER = "PAYMENT-REQUIRED";
export const HOLOSOL_PAYMENT_SIGNATURE_HEADER = "PAYMENT-SIGNATURE";
export const HOLOSOL_PAYMENT_RESPONSE_HEADER = "PAYMENT-RESPONSE";

/**
 *  Default mainnet x402 v2 facilitators (PayAI, Kobaru, Ultravioleta).
 */
export const HOLOSOL_PREFERRED_FACILITATORS = [
    "https://facilitator.payai.network",
    "https://facilitator.kobaru.io",
    "https://facilitator.ultravioletadao.xyz",
] as const;

export type HolosolEvmChainSlug =
    | "ethereum"
    | "base"
    | "arbitrum"
    | "optimism"
    | "polygon"
    | "avalanche"
    | "bnb"
    | "monad"
    | "sei"
    | "xlayer"
    | "hyperevm"
    | "elysium"
    | "robinhood";

export type HolosolEvmChainInfo = Readonly<{
    slug: HolosolEvmChainSlug;
    chainId: number;
    caip2: `eip155:${number}`;
    name: string;
}>;

/**
 *  All 13 EVM chains served by Holosol x402 v2 SuperRPC
 *  (``https://holosol.xyz/evm/{chain}`` and Zero-SDK ``/s/{token}/evm/{chain}``).
 */
export const HOLOSOL_EVM_CHAINS: Readonly<Record<HolosolEvmChainSlug, HolosolEvmChainInfo>> = Object.freeze({
    ethereum: Object.freeze({
        slug: "ethereum",
        chainId: 1,
        caip2: "eip155:1",
        name: "Ethereum",
    }),
    base: Object.freeze({
        slug: "base",
        chainId: 8453,
        caip2: "eip155:8453",
        name: "Base",
    }),
    arbitrum: Object.freeze({
        slug: "arbitrum",
        chainId: 42161,
        caip2: "eip155:42161",
        name: "Arbitrum One",
    }),
    optimism: Object.freeze({
        slug: "optimism",
        chainId: 10,
        caip2: "eip155:10",
        name: "OP Mainnet",
    }),
    polygon: Object.freeze({
        slug: "polygon",
        chainId: 137,
        caip2: "eip155:137",
        name: "Polygon PoS",
    }),
    avalanche: Object.freeze({
        slug: "avalanche",
        chainId: 43114,
        caip2: "eip155:43114",
        name: "Avalanche C-Chain",
    }),
    bnb: Object.freeze({
        slug: "bnb",
        chainId: 56,
        caip2: "eip155:56",
        name: "BNB Chain",
    }),
    monad: Object.freeze({
        slug: "monad",
        chainId: 143,
        caip2: "eip155:143",
        name: "Monad",
    }),
    sei: Object.freeze({
        slug: "sei",
        chainId: 1329,
        caip2: "eip155:1329",
        name: "Sei EVM",
    }),
    xlayer: Object.freeze({
        slug: "xlayer",
        chainId: 196,
        caip2: "eip155:196",
        name: "X Layer",
    }),
    hyperevm: Object.freeze({
        slug: "hyperevm",
        chainId: 999,
        caip2: "eip155:999",
        name: "HyperEVM",
    }),
    elysium: Object.freeze({
        slug: "elysium",
        chainId: 99901,
        caip2: "eip155:99901",
        name: "Elysium",
    }),
    robinhood: Object.freeze({
        slug: "robinhood",
        chainId: 4663,
        caip2: "eip155:4663",
        name: "Robinhood Chain",
    }),
});

export const HOLOSOL_EVM_CHAIN_BY_ID: Readonly<Record<number, HolosolEvmChainSlug>> = Object.freeze(
    Object.values(HOLOSOL_EVM_CHAINS).reduce((acc, info) => {
        acc[info.chainId] = info.slug;
        return acc;
    }, <Record<number, HolosolEvmChainSlug>>{ })
);

const HOLOSOL_CHAIN_ALIASES: Readonly<Record<string, HolosolEvmChainSlug>> = Object.freeze({
    "mainnet": "ethereum",
    "homestead": "ethereum",
    "eth": "ethereum",
    "arb": "arbitrum",
    "arbitrum-one": "arbitrum",
    "op": "optimism",
    "matic": "polygon",
    "avax": "avalanche",
    "bsc": "bnb",
    "x-layer": "xlayer",
    "4663": "robinhood",
});

export type HolosolEvmChainInput = HolosolEvmChainSlug | "4663" | Networkish;

export type HolosolEvmUrlOptions = {
    /** Override Holosol gateway origin (defaults to ``https://holosol.xyz``). */
    baseUrl?: string;
    /** Optional dApp identifier attached as ``?app=<appId>``. */
    appId?: string;
    /** Optional Zero-SDK session token to route via ``/s/{token}/evm/{chain}``. */
    zeroSdkToken?: string;
};

export type HolosolPaymentRequirements = Readonly<{
    scheme: string;
    network: string;
    amount: string;
    asset: string;
    payTo: string;
    maxTimeoutSeconds: number;
    extra?: Readonly<Record<string, unknown>>;
}>;

export type HolosolPaymentResource = Readonly<{
    url: string;
    description?: string;
    mimeType?: string;
    serviceName?: string;
    tags?: readonly string[];
}>;

export type HolosolPaymentRequired = Readonly<{
    x402Version: number;
    error?: string;
    resource?: HolosolPaymentResource;
    accepts: readonly HolosolPaymentRequirements[];
    extensions?: Readonly<Record<string, unknown>>;
}>;

export type HolosolPaymentPayload = Readonly<{
    x402Version: number;
    resource?: HolosolPaymentResource;
    accepted: HolosolPaymentRequirements;
    payload: Readonly<Record<string, unknown>>;
    extensions?: Readonly<Record<string, unknown>>;
}>;

export type HolosolPaymentResponse = Readonly<{
    success: boolean;
    transaction?: string;
    network?: string;
    payer?: string;
    creditsCharged?: number;
    creditsRemaining?: number;
    sessionToken?: string;
    errorReason?: string;
}>;

export type HolosolPaymentMetrics = Readonly<{
    execUs: number;
    actualCredits: number;
    creditsRemaining?: number;
}>;

export type HolosolPaymentPayHandler = (
    required: HolosolPaymentRequired,
    selectedRequirement: HolosolPaymentRequirements
) => Promise<HolosolPaymentPayload> | HolosolPaymentPayload;

export type HolosolRequirementSelectorOptions = {
    /** Optional hard cap on atomic ``amount`` accepted before invoking ``payHandler``. */
    maxAmount?: bigint | number | string;
    /** Prefer gasless rails advertising ``extra.feePayer`` (defaults to ``true``). */
    preferGasless?: boolean;
    /** Ordered facilitator URLs or substrings to prefer (defaults to PayAI, Kobaru, Ultravioleta). */
    preferredFacilitators?: readonly string[];
    /** Optional CAIP-2 network allowlist (e.g. ``["eip155:8453"]``). */
    preferredNetworks?: readonly string[];
    /** Optional scheme allowlist (e.g. ``["exact"]``). */
    preferredSchemes?: readonly string[];
};

export type HolosolX402Options = HolosolRequirementSelectorOptions & {
    /** Optional dApp identifier attached as ``?app=<appId>`` when not already present. */
    appId?: string;
    /** Underlying ethers ``FetchGetUrlFunc`` (defaults to ethers' active ``FetchRequest`` transport). */
    getUrlFunc?: FetchGetUrlFunc;
    /** Optional hook fired whenever HTTP ``402`` is received and decoded. */
    onPaymentRequired?: (
        required: HolosolPaymentRequired,
        selectedRequirement: HolosolPaymentRequirements
    ) => void;
    /** Optional hook fired whenever ``PAYMENT-RESPONSE`` is returned. */
    onPaymentResponse?: (
        response: HolosolPaymentResponse,
        metrics: HolosolPaymentMetrics
    ) => void;
    /** Async callback invoked on HTTP ``402`` to produce a signed x402 v2 ``PAYMENT-SIGNATURE`` payload. */
    payHandler?: HolosolPaymentPayHandler;
    /** Optional funded session token reused via ``Authorization: Bearer <token>`` (or ``/s/{token}`` when ``useZeroSdkUrl`` is ``true``). */
    sessionToken?: string;
    /** Optional Zero-SDK session token routed directly via plain ``/s/{token}/evm/{chain}`` URLs. */
    zeroSdkToken?: string;
    /** When ``true``, route cached/supplied session tokens through Zero-SDK ``/s/{token}/evm/{chain}`` URLs instead of Bearer headers. */
    useZeroSdkUrl?: boolean;
};

export type HolosolJsonRpcProviderOptions = JsonRpcApiProviderOptions & HolosolX402Options & {
    /** Override Holosol gateway origin (defaults to ``https://holosol.xyz``). */
    baseUrl?: string;
};

export type HolosolZeroSdkClaimOptions = Omit<HolosolX402Options, "zeroSdkToken" | "useZeroSdkUrl"> & {
    /** Override Holosol gateway origin (defaults to ``https://holosol.xyz``). */
    baseUrl?: string;
    /** Optional JSON body forwarded to ``POST /x402/claim`` (e.g. budget or metadata). */
    body?: Record<string, unknown>;
};

export type HolosolZeroSdkClaimResult = Readonly<{
    sessionToken: string;
    solanaUrl: string;
    evmUrls: Readonly<Record<HolosolEvmChainSlug, string>>;
    raw: Readonly<Record<string, unknown>>;
}>;


function getHeaderCaseInsensitive(
    headers: Readonly<Record<string, string>>,
    targetName: string
): string | undefined {
    const lower = targetName.toLowerCase();
    for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === lower) {
            return headers[key];
        }
    }
    return undefined;
}

function appendQueryParam(url: string, key: string, value: string): string {
    const hashIdx = url.indexOf("#");
    const base = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
    const hash = hashIdx >= 0 ? url.slice(hashIdx) : "";
    const queryIdx = base.indexOf("?");
    if (queryIdx >= 0) {
        const query = base.slice(queryIdx + 1);
        const parts = query.split("&");
        for (const part of parts) {
            const eq = part.indexOf("=");
            const k = eq >= 0 ? part.slice(0, eq) : part;
            if (k === key) {
                return url;
            }
        }
        const sep = query.length > 0 ? "&" : "";
        return `${ base }${ sep }${ encodeURIComponent(key) }=${ encodeURIComponent(value) }${ hash }`;
    }
    return `${ base }?${ encodeURIComponent(key) }=${ encodeURIComponent(value) }${ hash }`;
}

function applyZeroSdkPath(url: string, token: string): string {
    const encodedToken = encodeURIComponent(token.trim());
    // Replace existing /s/<old>/evm/ or inject /s/<token> before /evm/
    if (/\/s\/[^/?#]+\/evm\//i.test(url)) {
        return url.replace(/\/s\/[^/?#]+\/evm\//i, `/s/${ encodedToken }/evm/`);
    }
    if (/\/evm\//i.test(url)) {
        return url.replace(/\/evm\//i, `/s/${ encodedToken }/evm/`);
    }
    return url;
}

function stripZeroSdkPath(url: string): string {
    return url.replace(/\/s\/[^/?#]+\/evm\//i, "/evm/");
}

function hasZeroSdkPath(url: string): boolean {
    return /\/s\/[^/?#]+\/evm\//i.test(url);
}

/**
 *  Encodes %%value%% as a UTF-8 JSON base64 string (x402 v2 header format).
 */
export function encodeHolosolBase64Json(value: unknown): string {
    return encodeBase64(toUtf8Bytes(JSON.stringify(value)));
}

/**
 *  Decodes a base64 or base64url encoded JSON string (x402 v2 header format).
 */
export function decodeHolosolBase64Json<T>(encoded: string): T {
    const normalized = encoded.trim().replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLen);
    return JSON.parse(toUtf8String(decodeBase64(padded))) as T;
}

/**
 *  Resolves any of the 13 supported Holosol EVM chains from a slug,
 *  alias (e.g. ``"mainnet"``, ``"matic"``, ``"4663"``), CAIP-2 ID
 *  (e.g. ``"eip155:8453"``), numeric/bigint chain ID, or ethers [[Network]].
 */
export function resolveHolosolEvmChain(chain: HolosolEvmChainInput): HolosolEvmChainInfo {
    if (typeof(chain) === "number") {
        const slug = HOLOSOL_EVM_CHAIN_BY_ID[chain];
        assertArgument(
            slug != null,
            `unsupported Holosol EVM chain ID "${ chain }"`,
            "chain",
            chain
        );
        return HOLOSOL_EVM_CHAINS[slug];
    }

    if (typeof(chain) === "bigint") {
        const numeric = Number(chain);
        const slug = HOLOSOL_EVM_CHAIN_BY_ID[numeric];
        assertArgument(
            Number.isSafeInteger(numeric) && slug != null,
            `unsupported Holosol EVM chain ID "${ chain.toString() }"`,
            "chain",
            chain
        );
        return HOLOSOL_EVM_CHAINS[slug];
    }

    if (typeof(chain) === "object" && chain != null) {
        if ("chainId" in chain && chain.chainId != null) {
            return resolveHolosolEvmChain(chain.chainId);
        }
        if ("name" in chain && typeof(chain.name) === "string" && chain.name.length > 0) {
            return resolveHolosolEvmChain(chain.name);
        }
        assertArgument(false, "unsupported Holosol EVM network object", "chain", chain);
    }

    const raw = String(chain).trim().toLowerCase();
    const withoutCaip = raw.startsWith("eip155:") ? raw.slice("eip155:".length) : raw;

    if (withoutCaip in HOLOSOL_EVM_CHAINS) {
        return HOLOSOL_EVM_CHAINS[withoutCaip as HolosolEvmChainSlug];
    }

    if (withoutCaip in HOLOSOL_CHAIN_ALIASES) {
        return HOLOSOL_EVM_CHAINS[HOLOSOL_CHAIN_ALIASES[withoutCaip]];
    }

    if (/^0x[0-9a-f]+$/i.test(withoutCaip) || /^[0-9]+$/.test(withoutCaip)) {
        const numericId = Number(withoutCaip);
        if (Number.isInteger(numericId) && numericId in HOLOSOL_EVM_CHAIN_BY_ID) {
            return HOLOSOL_EVM_CHAINS[HOLOSOL_EVM_CHAIN_BY_ID[numericId]];
        }
    }

    assertArgument(
        false,
        `unsupported Holosol EVM chain "${ String(chain) }". Supported chains: ${ Object.keys(HOLOSOL_EVM_CHAINS).join(", ") }`,
        "chain",
        chain
    );
}

/**
 *  Resolves the Holosol SuperRPC URL for any of the 13 supported EVM chains:
 *  - Standard x402 v2 URL: ``https://holosol.xyz/evm/{chain}``
 *  - Zero-SDK session URL (when ``zeroSdkToken`` is provided):
 *    ``https://holosol.xyz/s/{token}/evm/{chain}``
 */
export function resolveHolosolEvmUrl(
    chain: HolosolEvmChainInput,
    options: HolosolEvmUrlOptions = { }
): string {
    const info = resolveHolosolEvmChain(chain);
    const origin = (options.baseUrl ?? HOLOSOL_EVM_BASE_URL).replace(/\/+$/, "");
    const token = options.zeroSdkToken?.trim();

    let url = token
        ? `${ origin }/s/${ encodeURIComponent(token) }/evm/${ info.slug }`
        : `${ origin }/evm/${ info.slug }`;

    if (options.appId) {
        url = appendQueryParam(url, "app", options.appId);
    }

    return url;
}

function getFacilitatorUrl(req: HolosolPaymentRequirements): string {
    const facilitator = req.extra?.facilitator;
    return typeof(facilitator) === "string" ? facilitator.toLowerCase() : "";
}

function hasGaslessFeePayer(req: HolosolPaymentRequirements): boolean {
    const feePayer = req.extra?.feePayer;
    return typeof(feePayer) === "string" && feePayer.length > 0;
}

function scoreRequirement(
    req: HolosolPaymentRequirements,
    preferredFacilitators: readonly string[],
    preferGasless: boolean
): number {
    let score = 0;
    if (preferGasless && hasGaslessFeePayer(req)) {
        score += 1000;
    }
    const facilitator = getFacilitatorUrl(req);
    if (facilitator) {
        const idx = preferredFacilitators.findIndex((f) =>
            facilitator.includes(f.toLowerCase())
        );
        if (idx !== -1) {
            score += 500 - idx * 50;
        }
    }
    if (req.scheme === "exact") {
        score += 25;
    }
    return score;
}

/**
 *  Picks the highest-priority x402 v2 payment requirement from
 *  ``PAYMENT-REQUIRED.accepts[]``.
 */
export function selectHolosolPaymentRequirement(
    required: HolosolPaymentRequired,
    options: HolosolRequirementSelectorOptions = { }
): HolosolPaymentRequirements {
    const {
        maxAmount,
        preferGasless = true,
        preferredFacilitators = HOLOSOL_PREFERRED_FACILITATORS,
        preferredNetworks,
        preferredSchemes,
    } = options;

    let candidates = [ ...required.accepts ];
    if (candidates.length === 0) {
        throw new Error("Holosol x402 PAYMENT-REQUIRED contains no accepts entries");
    }

    if (preferredNetworks && preferredNetworks.length > 0) {
        const networkMatches = candidates.filter((req) =>
            preferredNetworks.includes(req.network)
        );
        if (networkMatches.length > 0) {
            candidates = networkMatches;
        }
    }

    if (preferredSchemes && preferredSchemes.length > 0) {
        const schemeMatches = candidates.filter((req) =>
            preferredSchemes.includes(req.scheme)
        );
        if (schemeMatches.length > 0) {
            candidates = schemeMatches;
        }
    }

    candidates.sort(
        (a, b) =>
            scoreRequirement(b, preferredFacilitators, preferGasless) -
            scoreRequirement(a, preferredFacilitators, preferGasless)
    );

    const selected = candidates[0];
    if (maxAmount !== undefined) {
        const maxAtomic = BigInt(maxAmount);
        const reqAtomic = BigInt(selected.amount);
        if (reqAtomic > maxAtomic) {
            throw new Error(
                `Holosol x402 payment amount ${ reqAtomic.toString() } exceeds configured maxAmount ${ maxAtomic.toString() }`
            );
        }
    }

    return selected;
}

function extractPaymentRequired(resp: GetUrlResponse): HolosolPaymentRequired | null {
    const header = getHeaderCaseInsensitive(resp.headers, HOLOSOL_PAYMENT_REQUIRED_HEADER);
    if (header) {
        return decodeHolosolBase64Json<HolosolPaymentRequired>(header);
    }
    if (resp.body && resp.body.length > 0) {
        try {
            const parsed = JSON.parse(toUtf8String(resp.body));
            if (parsed && typeof(parsed) === "object" && Array.isArray(parsed.accepts)) {
                return parsed as HolosolPaymentRequired;
            }
        } catch {
            // Non-JSON 402 body
        }
    }
    return null;
}

function clearHeaderCaseInsensitive(req: FetchRequest, targetName: string): void {
    const lower = targetName.toLowerCase();
    const existingHeaders = req.headers;
    req.clearHeaders();
    for (const key of Object.keys(existingHeaders)) {
        if (key.toLowerCase() !== lower) {
            req.setHeader(key, existingHeaders[key]);
        }
    }
}

export type HolosolX402SessionState = {
    getSessionToken: () => string | undefined;
    setSessionToken: (token: string | undefined) => void;
};

/**
 *  Creates an ethers [[FetchGetUrlFunc]] that handles Holosol x402 v2
 *  HTTP ``402 PAYMENT-REQUIRED`` challenges, ``PAYMENT-SIGNATURE`` retries,
 *  ``PAYMENT-RESPONSE`` session token reuse, and Zero-SDK ``/s/{token}/evm/{chain}``
 *  path routing.
 */
export function createHolosolX402GetUrl(
    options: HolosolX402Options = { },
    sessionState?: HolosolX402SessionState
): FetchGetUrlFunc {
    const {
        appId,
        getUrlFunc,
        maxAmount,
        onPaymentRequired,
        onPaymentResponse,
        payHandler,
        preferGasless,
        preferredFacilitators,
        preferredNetworks,
        preferredSchemes,
        useZeroSdkUrl = false,
    } = options;

    let internalSessionToken = options.zeroSdkToken?.trim() || options.sessionToken?.trim() || undefined;
    const isZeroSdkMode = Boolean(options.zeroSdkToken?.trim()) || useZeroSdkUrl;

    const getToken = (): string | undefined =>
        sessionState ? sessionState.getSessionToken() : internalSessionToken;
    const setToken = (value: string | undefined): void => {
        const cleaned = value?.trim() || undefined;
        internalSessionToken = cleaned;
        if (sessionState) {
            sessionState.setSessionToken(cleaned);
        }
    };

    if (sessionState && internalSessionToken && !sessionState.getSessionToken()) {
        sessionState.setSessionToken(internalSessionToken);
    }

    return async (req: FetchRequest, signal?: FetchCancelSignal): Promise<GetUrlResponse> => {
        const baseGetUrl = getUrlFunc ?? (new FetchRequest(req.url)).getUrlFunc;

        const outbound = req.clone();
        if (appId) {
            outbound.url = appendQueryParam(outbound.url, "app", appId);
        }

        const activeToken = getToken();
        const alreadyHasAuth =
            outbound.getHeader("authorization") != null ||
            outbound.getHeader("x-api-key") != null;

        if (activeToken) {
            if (isZeroSdkMode) {
                outbound.url = applyZeroSdkPath(outbound.url, activeToken);
            } else if (!alreadyHasAuth && !hasZeroSdkPath(outbound.url)) {
                outbound.setHeader("authorization", `Bearer ${ activeToken }`);
            }
        }

        let resp = await baseGetUrl(outbound, signal);

        if (resp.statusCode === 402 && payHandler) {
            const required = extractPaymentRequired(resp);
            if (required) {
                const selectedRequirement = selectHolosolPaymentRequirement(required, {
                    maxAmount,
                    preferGasless,
                    preferredFacilitators,
                    preferredNetworks,
                    preferredSchemes,
                });

                onPaymentRequired?.(required, selectedRequirement);

                const paymentPayload = await payHandler(required, selectedRequirement);
                const encodedSignature = encodeHolosolBase64Json(paymentPayload);

                // Clear stale session token before retrying with fresh x402 signature
                setToken(undefined);

                const retryReq = req.clone();
                if (appId) {
                    retryReq.url = appendQueryParam(retryReq.url, "app", appId);
                }
                // Strip any expired /s/{token} segment so retry hits /evm/{chain} cleanly
                retryReq.url = stripZeroSdkPath(retryReq.url);
                clearHeaderCaseInsensitive(retryReq, "authorization");
                retryReq.setHeader(HOLOSOL_PAYMENT_SIGNATURE_HEADER, encodedSignature);

                resp = await baseGetUrl(retryReq, signal);
            }
        }

        const sessionHeader = getHeaderCaseInsensitive(resp.headers, "x-holosol-session");
        if (sessionHeader && sessionHeader.trim().length > 0) {
            setToken(sessionHeader);
        }

        const paymentResponseHeader = getHeaderCaseInsensitive(
            resp.headers,
            HOLOSOL_PAYMENT_RESPONSE_HEADER
        );
        if (paymentResponseHeader) {
            const decoded = decodeHolosolBase64Json<HolosolPaymentResponse>(
                paymentResponseHeader
            );
            if (typeof(decoded.sessionToken) === "string" && decoded.sessionToken.length > 0) {
                setToken(decoded.sessionToken);
            }
            if (onPaymentResponse) {
                const execUs = Number(
                    getHeaderCaseInsensitive(resp.headers, "x-holosol-exec-us") ?? "0"
                );
                const actualCredits = Number(
                    getHeaderCaseInsensitive(resp.headers, "x-holosol-credits-charged") ??
                    getHeaderCaseInsensitive(resp.headers, "x-holosol-actual-credits") ??
                    "0"
                );
                const remainingRaw = getHeaderCaseInsensitive(
                    resp.headers,
                    "x-holosol-credits-remaining"
                );
                const creditsRemaining = remainingRaw != null
                    ? Number(remainingRaw)
                    : decoded.creditsRemaining;
                onPaymentResponse(decoded, {
                    execUs,
                    actualCredits,
                    creditsRemaining,
                });
            }
        }

        return resp;
    };
}

/**
 *  Claims a Zero-SDK funded session token from ``POST https://holosol.xyz/x402/claim``
 *  (negotiating HTTP ``402 PAYMENT-REQUIRED`` via ``payHandler`` if required) and
 *  returns ready-to-use ``/s/{token}/evm/{chain}`` URLs for all 13 EVM chains.
 */
export async function claimHolosolZeroSdkSession(
    options: HolosolZeroSdkClaimOptions = { }
): Promise<HolosolZeroSdkClaimResult> {
    const origin = (options.baseUrl ?? HOLOSOL_EVM_BASE_URL).replace(/\/+$/, "");
    let claimUrl = `${ origin }/x402/claim`;
    if (options.appId) {
        claimUrl = appendQueryParam(claimUrl, "app", options.appId);
    }

    const request = new FetchRequest(claimUrl);
    request.method = "POST";
    request.setHeader("content-type", "application/json");
    request.body = JSON.stringify(options.body ?? { });
    request.getUrlFunc = createHolosolX402GetUrl({
        ...options,
        useZeroSdkUrl: false,
    });

    const response = await request.send();
    response.assertOk();

    const raw = (response.bodyJson ?? { }) as Record<string, unknown>;
    const tokenCandidate =
        (typeof(raw.sessionToken) === "string" && raw.sessionToken) ||
        (typeof(raw.token) === "string" && raw.token) ||
        response.getHeader("x-holosol-session") ||
        "";

    if (!tokenCandidate.trim()) {
        throw new Error("Holosol /x402/claim response did not contain a sessionToken");
    }

    const sessionToken = tokenCandidate.trim();
    const evmUrls = Object.keys(HOLOSOL_EVM_CHAINS).reduce((acc, slug) => {
        const typedSlug = slug as HolosolEvmChainSlug;
        acc[typedSlug] = resolveHolosolEvmUrl(typedSlug, {
            baseUrl: origin,
            appId: options.appId,
            zeroSdkToken: sessionToken,
        });
        return acc;
    }, <Record<HolosolEvmChainSlug, string>>{ });

    let solanaUrl = typeof(raw.rpcUrl) === "string" && raw.rpcUrl.trim()
        ? raw.rpcUrl.trim()
        : `${ origin }/s/${ encodeURIComponent(sessionToken) }`;
    if (options.appId) {
        solanaUrl = appendQueryParam(solanaUrl, "app", options.appId);
    }

    return Object.freeze({
        sessionToken,
        solanaUrl,
        evmUrls: Object.freeze(evmUrls),
        raw: Object.freeze(raw),
    });
}


/**
 *  The **HolosolJsonRpcProvider** connects to Holosol SuperRPC
 *  (``https://holosol.xyz/evm/{chain}`` or Zero-SDK ``/s/{token}/evm/{chain}``)
 *  across all 13 supported EVM chains with built-in x402 v2 auto-pay and
 *  reusable session caching.
 *
 *  @example:
 *    // Standard x402 v2 auto-pay
 *    const provider = new HolosolJsonRpcProvider("base", { payHandler });
 *
 *    // Zero-SDK funded session URL (/s/{token}/evm/robinhood)
 *    const provider = new HolosolJsonRpcProvider("robinhood", {
 *        zeroSdkToken: "hs_your_funded_session_token"
 *    });
 */
export class HolosolJsonRpcProvider extends JsonRpcProvider {
    /**
     *  Resolved Holosol EVM chain metadata (slug, chainId, CAIP-2, display name).
     */
    readonly chainInfo!: HolosolEvmChainInfo;

    /**
     *  Holosol gateway origin URL (default: ``https://holosol.xyz``).
     */
    readonly baseUrl!: string;

    /**
     *  Initial resolved JSON-RPC endpoint URL.
     */
    readonly endpointUrl!: string;

    #options: HolosolJsonRpcProviderOptions;
    #sessionToken: string | undefined;

    /**
     *  Creates a new **HolosolJsonRpcProvider** for any of the 13 Holosol EVM chains.
     *  Defaults to Ethereum mainnet (``"ethereum"``) when %%chain%% is omitted.
     */
    constructor(
        chain: HolosolEvmChainInput = "ethereum",
        options: HolosolJsonRpcProviderOptions = { }
    ) {
        const chainInfo = resolveHolosolEvmChain(chain);
        const baseUrl = (options.baseUrl ?? HOLOSOL_EVM_BASE_URL).replace(/\/+$/, "");
        const network = HolosolJsonRpcProvider.getNetwork(chainInfo.slug);

        const initialToken = options.zeroSdkToken?.trim() || options.sessionToken?.trim() || undefined;
        let currentToken: string | undefined = initialToken;

        const sessionState: HolosolX402SessionState = {
            getSessionToken: () => currentToken,
            setSessionToken: (token) => { currentToken = token; },
        };

        const request = HolosolJsonRpcProvider.getRequest(chainInfo.slug, options, sessionState);
        const endpointUrl = request.url;

        const {
            baseUrl: _baseUrl,
            appId: _appId,
            getUrlFunc: _getUrlFunc,
            maxAmount: _maxAmount,
            onPaymentRequired: _onPaymentRequired,
            onPaymentResponse: _onPaymentResponse,
            payHandler: _payHandler,
            preferGasless: _preferGasless,
            preferredFacilitators: _preferredFacilitators,
            preferredNetworks: _preferredNetworks,
            preferredSchemes: _preferredSchemes,
            sessionToken: _sessionToken,
            zeroSdkToken: _zeroSdkToken,
            useZeroSdkUrl: _useZeroSdkUrl,
            ...rpcOptions
        } = options;

        super(request, network, {
            staticNetwork: network,
            ...rpcOptions,
        });

        this.#options = { ...options };
        this.#sessionToken = currentToken;

        // Re-bind sessionState to this.#sessionToken now that `this` is initialized
        sessionState.getSessionToken = () => this.#sessionToken;
        sessionState.setSessionToken = (token) => { this.#sessionToken = token; };

        defineProperties<HolosolJsonRpcProvider>(this, {
            chainInfo,
            baseUrl,
            endpointUrl,
        });
    }

    /**
     *  The currently active session token (supplied or learned from ``PAYMENT-RESPONSE``).
     */
    get sessionToken(): string | undefined {
        return this.#sessionToken;
    }

    set sessionToken(value: string | undefined) {
        this.#sessionToken = value?.trim() || undefined;
    }

    _getProvider(chainId: number): AbstractProvider {
        try {
            return new HolosolJsonRpcProvider(chainId, {
                ...this.#options,
                sessionToken: this.#sessionToken ?? this.#options.sessionToken,
            });
        } catch {
            // Fall back to default provider lookup for non-Holosol chain IDs
        }
        return super._getProvider(chainId);
    }

    /**
     *  Returns an ethers [[Network]] configured for the given Holosol EVM %%chain%%.
     *  Preserves built-in ethers plugins (such as ENS) for known networks and
     *  assigns canonical names for newer EVM chains (e.g. Monad, Sei, HyperEVM,
     *  Elysium, Robinhood).
     */
    static getNetwork(chain: HolosolEvmChainInput): Network {
        const info = resolveHolosolEvmChain(chain);
        const builtIn = Network.from(info.chainId);
        if (builtIn.name === "unknown") {
            return new Network(info.slug, info.chainId);
        }
        return builtIn;
    }

    /**
     *  Returns a configured [[FetchRequest]] targeting the Holosol SuperRPC
     *  endpoint (``/evm/{chain}`` or Zero-SDK ``/s/{token}/evm/{chain}``)
     *  with x402 v2 auto-pay and session reuse wired into ``getUrlFunc``.
     */
    static getRequest(
        chain: HolosolEvmChainInput,
        options: HolosolJsonRpcProviderOptions = { },
        sessionState?: HolosolX402SessionState
    ): FetchRequest {
        const info = resolveHolosolEvmChain(chain);
        const zeroSdkToken = options.zeroSdkToken?.trim()
            || (options.useZeroSdkUrl ? options.sessionToken?.trim() : undefined);

        const url = resolveHolosolEvmUrl(info.slug, {
            baseUrl: options.baseUrl,
            appId: options.appId,
            zeroSdkToken,
        });

        const request = new FetchRequest(url);
        request.allowGzip = true;

        const needsX402Wrapper = Boolean(
            options.payHandler ||
            options.sessionToken ||
            options.zeroSdkToken ||
            options.useZeroSdkUrl ||
            options.onPaymentRequired ||
            options.onPaymentResponse ||
            options.getUrlFunc ||
            sessionState
        );

        if (needsX402Wrapper) {
            request.getUrlFunc = createHolosolX402GetUrl(options, sessionState);
        }

        return request;
    }

    /**
     *  Claims a Zero-SDK funded session from ``POST /x402/claim`` and returns
     *  ready-to-use ``/s/{token}/evm/{chain}`` URLs plus the session token.
     */
    static claimZeroSdkSession(
        options: HolosolZeroSdkClaimOptions = { }
    ): Promise<HolosolZeroSdkClaimResult> {
        return claimHolosolZeroSdkSession(options);
    }
}
