"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.HolosolJsonRpcProvider = exports.claimHolosolZeroSdkSession = exports.createHolosolX402GetUrl = exports.selectHolosolPaymentRequirement = exports.resolveHolosolEvmUrl = exports.resolveHolosolEvmChain = exports.decodeHolosolBase64Json = exports.encodeHolosolBase64Json = exports.HOLOSOL_EVM_CHAIN_BY_ID = exports.HOLOSOL_EVM_CHAINS = exports.HOLOSOL_PREFERRED_FACILITATORS = exports.HOLOSOL_PAYMENT_RESPONSE_HEADER = exports.HOLOSOL_PAYMENT_SIGNATURE_HEADER = exports.HOLOSOL_PAYMENT_REQUIRED_HEADER = exports.HOLOSOL_X402_VERSION = exports.HOLOSOL_EVM_BASE_URL = void 0;
const index_js_1 = require("../utils/index.js");
const network_js_1 = require("./network.js");
const provider_jsonrpc_js_1 = require("./provider-jsonrpc.js");
exports.HOLOSOL_EVM_BASE_URL = "https://holosol.xyz";
exports.HOLOSOL_X402_VERSION = 2;
exports.HOLOSOL_PAYMENT_REQUIRED_HEADER = "PAYMENT-REQUIRED";
exports.HOLOSOL_PAYMENT_SIGNATURE_HEADER = "PAYMENT-SIGNATURE";
exports.HOLOSOL_PAYMENT_RESPONSE_HEADER = "PAYMENT-RESPONSE";
/**
 *  Default mainnet x402 v2 facilitators (PayAI, Kobaru, Ultravioleta).
 */
exports.HOLOSOL_PREFERRED_FACILITATORS = [
    "https://facilitator.payai.network",
    "https://facilitator.kobaru.io",
    "https://facilitator.ultravioletadao.xyz",
];
/**
 *  All 13 EVM chains served by Holosol x402 v2 SuperRPC
 *  (``https://holosol.xyz/evm/{chain}`` and Zero-SDK ``/s/{token}/evm/{chain}``).
 */
exports.HOLOSOL_EVM_CHAINS = Object.freeze({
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
exports.HOLOSOL_EVM_CHAIN_BY_ID = Object.freeze(Object.values(exports.HOLOSOL_EVM_CHAINS).reduce((acc, info) => {
    acc[info.chainId] = info.slug;
    return acc;
}, {}));
const HOLOSOL_CHAIN_ALIASES = Object.freeze({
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
function getHeaderCaseInsensitive(headers, targetName) {
    const lower = targetName.toLowerCase();
    for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === lower) {
            return headers[key];
        }
    }
    return undefined;
}
function appendQueryParam(url, key, value) {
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
        return `${base}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}${hash}`;
    }
    return `${base}?${encodeURIComponent(key)}=${encodeURIComponent(value)}${hash}`;
}
function applyZeroSdkPath(url, token) {
    const encodedToken = encodeURIComponent(token.trim());
    // Replace existing /s/<old>/evm/ or inject /s/<token> before /evm/
    if (/\/s\/[^/?#]+\/evm\//i.test(url)) {
        return url.replace(/\/s\/[^/?#]+\/evm\//i, `/s/${encodedToken}/evm/`);
    }
    if (/\/evm\//i.test(url)) {
        return url.replace(/\/evm\//i, `/s/${encodedToken}/evm/`);
    }
    return url;
}
function stripZeroSdkPath(url) {
    return url.replace(/\/s\/[^/?#]+\/evm\//i, "/evm/");
}
function hasZeroSdkPath(url) {
    return /\/s\/[^/?#]+\/evm\//i.test(url);
}
/**
 *  Encodes %%value%% as a UTF-8 JSON base64 string (x402 v2 header format).
 */
function encodeHolosolBase64Json(value) {
    return (0, index_js_1.encodeBase64)((0, index_js_1.toUtf8Bytes)(JSON.stringify(value)));
}
exports.encodeHolosolBase64Json = encodeHolosolBase64Json;
/**
 *  Decodes a base64 or base64url encoded JSON string (x402 v2 header format).
 */
function decodeHolosolBase64Json(encoded) {
    const normalized = encoded.trim().replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLen);
    return JSON.parse((0, index_js_1.toUtf8String)((0, index_js_1.decodeBase64)(padded)));
}
exports.decodeHolosolBase64Json = decodeHolosolBase64Json;
/**
 *  Resolves any of the 13 supported Holosol EVM chains from a slug,
 *  alias (e.g. ``"mainnet"``, ``"matic"``, ``"4663"``), CAIP-2 ID
 *  (e.g. ``"eip155:8453"``), numeric/bigint chain ID, or ethers [[Network]].
 */
function resolveHolosolEvmChain(chain) {
    if (typeof (chain) === "number") {
        const slug = exports.HOLOSOL_EVM_CHAIN_BY_ID[chain];
        (0, index_js_1.assertArgument)(slug != null, `unsupported Holosol EVM chain ID "${chain}"`, "chain", chain);
        return exports.HOLOSOL_EVM_CHAINS[slug];
    }
    if (typeof (chain) === "bigint") {
        const numeric = Number(chain);
        const slug = exports.HOLOSOL_EVM_CHAIN_BY_ID[numeric];
        (0, index_js_1.assertArgument)(Number.isSafeInteger(numeric) && slug != null, `unsupported Holosol EVM chain ID "${chain.toString()}"`, "chain", chain);
        return exports.HOLOSOL_EVM_CHAINS[slug];
    }
    if (typeof (chain) === "object" && chain != null) {
        if ("chainId" in chain && chain.chainId != null) {
            return resolveHolosolEvmChain(chain.chainId);
        }
        if ("name" in chain && typeof (chain.name) === "string" && chain.name.length > 0) {
            return resolveHolosolEvmChain(chain.name);
        }
        (0, index_js_1.assertArgument)(false, "unsupported Holosol EVM network object", "chain", chain);
    }
    const raw = String(chain).trim().toLowerCase();
    const withoutCaip = raw.startsWith("eip155:") ? raw.slice("eip155:".length) : raw;
    if (withoutCaip in exports.HOLOSOL_EVM_CHAINS) {
        return exports.HOLOSOL_EVM_CHAINS[withoutCaip];
    }
    if (withoutCaip in HOLOSOL_CHAIN_ALIASES) {
        return exports.HOLOSOL_EVM_CHAINS[HOLOSOL_CHAIN_ALIASES[withoutCaip]];
    }
    if (/^0x[0-9a-f]+$/i.test(withoutCaip) || /^[0-9]+$/.test(withoutCaip)) {
        const numericId = Number(withoutCaip);
        if (Number.isInteger(numericId) && numericId in exports.HOLOSOL_EVM_CHAIN_BY_ID) {
            return exports.HOLOSOL_EVM_CHAINS[exports.HOLOSOL_EVM_CHAIN_BY_ID[numericId]];
        }
    }
    (0, index_js_1.assertArgument)(false, `unsupported Holosol EVM chain "${String(chain)}". Supported chains: ${Object.keys(exports.HOLOSOL_EVM_CHAINS).join(", ")}`, "chain", chain);
}
exports.resolveHolosolEvmChain = resolveHolosolEvmChain;
/**
 *  Resolves the Holosol SuperRPC URL for any of the 13 supported EVM chains:
 *  - Standard x402 v2 URL: ``https://holosol.xyz/evm/{chain}``
 *  - Zero-SDK session URL (when ``zeroSdkToken`` is provided):
 *    ``https://holosol.xyz/s/{token}/evm/{chain}``
 */
function resolveHolosolEvmUrl(chain, options = {}) {
    const info = resolveHolosolEvmChain(chain);
    const origin = (options.baseUrl ?? exports.HOLOSOL_EVM_BASE_URL).replace(/\/+$/, "");
    const token = options.zeroSdkToken?.trim();
    let url = token
        ? `${origin}/s/${encodeURIComponent(token)}/evm/${info.slug}`
        : `${origin}/evm/${info.slug}`;
    if (options.appId) {
        url = appendQueryParam(url, "app", options.appId);
    }
    return url;
}
exports.resolveHolosolEvmUrl = resolveHolosolEvmUrl;
function getFacilitatorUrl(req) {
    const facilitator = req.extra?.facilitator;
    return typeof (facilitator) === "string" ? facilitator.toLowerCase() : "";
}
function hasGaslessFeePayer(req) {
    const feePayer = req.extra?.feePayer;
    return typeof (feePayer) === "string" && feePayer.length > 0;
}
function scoreRequirement(req, preferredFacilitators, preferGasless) {
    let score = 0;
    if (preferGasless && hasGaslessFeePayer(req)) {
        score += 1000;
    }
    const facilitator = getFacilitatorUrl(req);
    if (facilitator) {
        const idx = preferredFacilitators.findIndex((f) => facilitator.includes(f.toLowerCase()));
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
function selectHolosolPaymentRequirement(required, options = {}) {
    const { maxAmount, preferGasless = true, preferredFacilitators = exports.HOLOSOL_PREFERRED_FACILITATORS, preferredNetworks, preferredSchemes, } = options;
    let candidates = [...required.accepts];
    if (candidates.length === 0) {
        throw new Error("Holosol x402 PAYMENT-REQUIRED contains no accepts entries");
    }
    if (preferredNetworks && preferredNetworks.length > 0) {
        const networkMatches = candidates.filter((req) => preferredNetworks.includes(req.network));
        if (networkMatches.length > 0) {
            candidates = networkMatches;
        }
    }
    if (preferredSchemes && preferredSchemes.length > 0) {
        const schemeMatches = candidates.filter((req) => preferredSchemes.includes(req.scheme));
        if (schemeMatches.length > 0) {
            candidates = schemeMatches;
        }
    }
    candidates.sort((a, b) => scoreRequirement(b, preferredFacilitators, preferGasless) -
        scoreRequirement(a, preferredFacilitators, preferGasless));
    const selected = candidates[0];
    if (maxAmount !== undefined) {
        const maxAtomic = BigInt(maxAmount);
        const reqAtomic = BigInt(selected.amount);
        if (reqAtomic > maxAtomic) {
            throw new Error(`Holosol x402 payment amount ${reqAtomic.toString()} exceeds configured maxAmount ${maxAtomic.toString()}`);
        }
    }
    return selected;
}
exports.selectHolosolPaymentRequirement = selectHolosolPaymentRequirement;
function extractPaymentRequired(resp) {
    const header = getHeaderCaseInsensitive(resp.headers, exports.HOLOSOL_PAYMENT_REQUIRED_HEADER);
    if (header) {
        return decodeHolosolBase64Json(header);
    }
    if (resp.body && resp.body.length > 0) {
        try {
            const parsed = JSON.parse((0, index_js_1.toUtf8String)(resp.body));
            if (parsed && typeof (parsed) === "object" && Array.isArray(parsed.accepts)) {
                return parsed;
            }
        }
        catch {
            // Non-JSON 402 body
        }
    }
    return null;
}
function clearHeaderCaseInsensitive(req, targetName) {
    const lower = targetName.toLowerCase();
    const existingHeaders = req.headers;
    req.clearHeaders();
    for (const key of Object.keys(existingHeaders)) {
        if (key.toLowerCase() !== lower) {
            req.setHeader(key, existingHeaders[key]);
        }
    }
}
/**
 *  Creates an ethers [[FetchGetUrlFunc]] that handles Holosol x402 v2
 *  HTTP ``402 PAYMENT-REQUIRED`` challenges, ``PAYMENT-SIGNATURE`` retries,
 *  ``PAYMENT-RESPONSE`` session token reuse, and Zero-SDK ``/s/{token}/evm/{chain}``
 *  path routing.
 */
function createHolosolX402GetUrl(options = {}, sessionState) {
    const { appId, getUrlFunc, maxAmount, onPaymentRequired, onPaymentResponse, payHandler, preferGasless, preferredFacilitators, preferredNetworks, preferredSchemes, useZeroSdkUrl = false, } = options;
    let internalSessionToken = options.zeroSdkToken?.trim() || options.sessionToken?.trim() || undefined;
    const isZeroSdkMode = Boolean(options.zeroSdkToken?.trim()) || useZeroSdkUrl;
    const getToken = () => sessionState ? sessionState.getSessionToken() : internalSessionToken;
    const setToken = (value) => {
        const cleaned = value?.trim() || undefined;
        internalSessionToken = cleaned;
        if (sessionState) {
            sessionState.setSessionToken(cleaned);
        }
    };
    if (sessionState && internalSessionToken && !sessionState.getSessionToken()) {
        sessionState.setSessionToken(internalSessionToken);
    }
    return async (req, signal) => {
        const baseGetUrl = getUrlFunc ?? (new index_js_1.FetchRequest(req.url)).getUrlFunc;
        const outbound = req.clone();
        if (appId) {
            outbound.url = appendQueryParam(outbound.url, "app", appId);
        }
        const activeToken = getToken();
        const alreadyHasAuth = outbound.getHeader("authorization") != null ||
            outbound.getHeader("x-api-key") != null;
        if (activeToken) {
            if (isZeroSdkMode) {
                outbound.url = applyZeroSdkPath(outbound.url, activeToken);
            }
            else if (!alreadyHasAuth && !hasZeroSdkPath(outbound.url)) {
                outbound.setHeader("authorization", `Bearer ${activeToken}`);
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
                retryReq.setHeader(exports.HOLOSOL_PAYMENT_SIGNATURE_HEADER, encodedSignature);
                resp = await baseGetUrl(retryReq, signal);
            }
        }
        const sessionHeader = getHeaderCaseInsensitive(resp.headers, "x-holosol-session");
        if (sessionHeader && sessionHeader.trim().length > 0) {
            setToken(sessionHeader);
        }
        const paymentResponseHeader = getHeaderCaseInsensitive(resp.headers, exports.HOLOSOL_PAYMENT_RESPONSE_HEADER);
        if (paymentResponseHeader) {
            const decoded = decodeHolosolBase64Json(paymentResponseHeader);
            if (typeof (decoded.sessionToken) === "string" && decoded.sessionToken.length > 0) {
                setToken(decoded.sessionToken);
            }
            if (onPaymentResponse) {
                const execUs = Number(getHeaderCaseInsensitive(resp.headers, "x-holosol-exec-us") ?? "0");
                const actualCredits = Number(getHeaderCaseInsensitive(resp.headers, "x-holosol-credits-charged") ?? getHeaderCaseInsensitive(resp.headers, "x-holosol-actual-credits") ?? "0");
                const remainingRaw = getHeaderCaseInsensitive(resp.headers, "x-holosol-credits-remaining");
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
exports.createHolosolX402GetUrl = createHolosolX402GetUrl;
/**
 *  Claims a Zero-SDK funded session token from ``POST https://holosol.xyz/x402/claim``
 *  (negotiating HTTP ``402 PAYMENT-REQUIRED`` via ``payHandler`` if required) and
 *  returns ready-to-use ``/s/{token}/evm/{chain}`` URLs for all 13 EVM chains.
 */
async function claimHolosolZeroSdkSession(options = {}) {
    const origin = (options.baseUrl ?? exports.HOLOSOL_EVM_BASE_URL).replace(/\/+$/, "");
    let claimUrl = `${origin}/x402/claim`;
    if (options.appId) {
        claimUrl = appendQueryParam(claimUrl, "app", options.appId);
    }
    const request = new index_js_1.FetchRequest(claimUrl);
    request.method = "POST";
    request.setHeader("content-type", "application/json");
    request.body = JSON.stringify(options.body ?? {});
    request.getUrlFunc = createHolosolX402GetUrl({
        ...options,
        useZeroSdkUrl: false,
    });
    const response = await request.send();
    response.assertOk();
    const raw = (response.bodyJson ?? {});
    const tokenCandidate = (typeof (raw.sessionToken) === "string" && raw.sessionToken) ||
        (typeof (raw.token) === "string" && raw.token) ||
        response.getHeader("x-holosol-session") ||
        "";
    if (!tokenCandidate.trim()) {
        throw new Error("Holosol /x402/claim response did not contain a sessionToken");
    }
    const sessionToken = tokenCandidate.trim();
    const evmUrls = Object.keys(exports.HOLOSOL_EVM_CHAINS).reduce((acc, slug) => {
        const typedSlug = slug;
        acc[typedSlug] = resolveHolosolEvmUrl(typedSlug, {
            baseUrl: origin,
            appId: options.appId,
            zeroSdkToken: sessionToken,
        });
        return acc;
    }, {});
    let solanaUrl = typeof (raw.rpcUrl) === "string" && raw.rpcUrl.trim()
        ? raw.rpcUrl.trim()
        : `${origin}/s/${encodeURIComponent(sessionToken)}`;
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
exports.claimHolosolZeroSdkSession = claimHolosolZeroSdkSession;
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
class HolosolJsonRpcProvider extends provider_jsonrpc_js_1.JsonRpcProvider {
    /**
     *  Resolved Holosol EVM chain metadata (slug, chainId, CAIP-2, display name).
     */
    chainInfo;
    /**
     *  Holosol gateway origin URL (default: ``https://holosol.xyz``).
     */
    baseUrl;
    /**
     *  Initial resolved JSON-RPC endpoint URL.
     */
    endpointUrl;
    #options;
    #sessionToken;
    /**
     *  Creates a new **HolosolJsonRpcProvider** for any of the 13 Holosol EVM chains.
     *  Defaults to Ethereum mainnet (``"ethereum"``) when %%chain%% is omitted.
     */
    constructor(chain = "ethereum", options = {}) {
        const chainInfo = resolveHolosolEvmChain(chain);
        const baseUrl = (options.baseUrl ?? exports.HOLOSOL_EVM_BASE_URL).replace(/\/+$/, "");
        const network = HolosolJsonRpcProvider.getNetwork(chainInfo.slug);
        const initialToken = options.zeroSdkToken?.trim() || options.sessionToken?.trim() || undefined;
        let currentToken = initialToken;
        const sessionState = {
            getSessionToken: () => currentToken,
            setSessionToken: (token) => { currentToken = token; },
        };
        const request = HolosolJsonRpcProvider.getRequest(chainInfo.slug, options, sessionState);
        const endpointUrl = request.url;
        const { baseUrl: _baseUrl, appId: _appId, getUrlFunc: _getUrlFunc, maxAmount: _maxAmount, onPaymentRequired: _onPaymentRequired, onPaymentResponse: _onPaymentResponse, payHandler: _payHandler, preferGasless: _preferGasless, preferredFacilitators: _preferredFacilitators, preferredNetworks: _preferredNetworks, preferredSchemes: _preferredSchemes, sessionToken: _sessionToken, zeroSdkToken: _zeroSdkToken, useZeroSdkUrl: _useZeroSdkUrl, ...rpcOptions } = options;
        super(request, network, {
            staticNetwork: network,
            ...rpcOptions,
        });
        this.#options = { ...options };
        this.#sessionToken = currentToken;
        // Re-bind sessionState to this.#sessionToken now that `this` is initialized
        sessionState.getSessionToken = () => this.#sessionToken;
        sessionState.setSessionToken = (token) => { this.#sessionToken = token; };
        (0, index_js_1.defineProperties)(this, {
            chainInfo,
            baseUrl,
            endpointUrl,
        });
    }
    /**
     *  The currently active session token (supplied or learned from ``PAYMENT-RESPONSE``).
     */
    get sessionToken() {
        return this.#sessionToken;
    }
    set sessionToken(value) {
        this.#sessionToken = value?.trim() || undefined;
    }
    _getProvider(chainId) {
        try {
            return new HolosolJsonRpcProvider(chainId, {
                ...this.#options,
                sessionToken: this.#sessionToken ?? this.#options.sessionToken,
            });
        }
        catch {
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
    static getNetwork(chain) {
        const info = resolveHolosolEvmChain(chain);
        const builtIn = network_js_1.Network.from(info.chainId);
        if (builtIn.name === "unknown") {
            return new network_js_1.Network(info.slug, info.chainId);
        }
        return builtIn;
    }
    /**
     *  Returns a configured [[FetchRequest]] targeting the Holosol SuperRPC
     *  endpoint (``/evm/{chain}`` or Zero-SDK ``/s/{token}/evm/{chain}``)
     *  with x402 v2 auto-pay and session reuse wired into ``getUrlFunc``.
     */
    static getRequest(chain, options = {}, sessionState) {
        const info = resolveHolosolEvmChain(chain);
        const zeroSdkToken = options.zeroSdkToken?.trim()
            || (options.useZeroSdkUrl ? options.sessionToken?.trim() : undefined);
        const url = resolveHolosolEvmUrl(info.slug, {
            baseUrl: options.baseUrl,
            appId: options.appId,
            zeroSdkToken,
        });
        const request = new index_js_1.FetchRequest(url);
        request.allowGzip = true;
        const needsX402Wrapper = Boolean(options.payHandler ||
            options.sessionToken ||
            options.zeroSdkToken ||
            options.useZeroSdkUrl ||
            options.onPaymentRequired ||
            options.onPaymentResponse ||
            options.getUrlFunc ||
            sessionState);
        if (needsX402Wrapper) {
            request.getUrlFunc = createHolosolX402GetUrl(options, sessionState);
        }
        return request;
    }
    /**
     *  Claims a Zero-SDK funded session from ``POST /x402/claim`` and returns
     *  ready-to-use ``/s/{token}/evm/{chain}`` URLs plus the session token.
     */
    static claimZeroSdkSession(options = {}) {
        return claimHolosolZeroSdkSession(options);
    }
}
exports.HolosolJsonRpcProvider = HolosolJsonRpcProvider;
//# sourceMappingURL=provider-holosol.js.map