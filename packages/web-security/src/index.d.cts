export interface PolicyOptions {
  /** A per-response nonce (admin app). Without one, inline scripts are allowed (static public apps). */
  nonce?: string;
  development?: boolean;
  connect?: string[];
  scripts?: string[];
  frames?: string[];
  images?: string[];
}

export declare function createNonce(): string;
/** Where images are served from (ADR 0014): production, test, local RustFS. */
export declare const IMAGE_ORIGINS: readonly string[];
export declare function contentSecurityPolicy(options?: PolicyOptions): string;
export declare function correlationId(incoming: { get(name: string): string | null }): string;
export declare function nonceRequestHeaders(incoming: Headers, options?: Omit<PolicyOptions, "nonce">): { headers: Headers; csp: string; correlationId: string };
export declare function permissionsPolicy(): string;
export declare function securityHeaders(options?: { csp?: string; referrerPolicy?: string }): { key: string; value: string }[];
export declare function apiCallHeaders(incoming: { get(name: string): string | null }): Record<string, string>;
export declare function isCrossSiteRequest(request: Request): boolean;

export type DeploymentBadge = { key: "test" | "dev"; label: string; color: string };
export declare function deploymentBadge(): DeploymentBadge | null;
export declare function indexable(): boolean;
