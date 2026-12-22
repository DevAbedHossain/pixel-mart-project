/**
 * Minimal typings for `sslcommerz-lts` (the package ships none).
 * Only the members this API uses are declared.
 */
declare module "sslcommerz-lts" {
    /** Init response; network errors come back as `{ message, code }` instead of throwing. */
    export interface SSLCommerzInitResponse {
        status?: string;
        GatewayPageURL?: string;
        failedreason?: string;
        message?: string;
        code?: string;
    }

    /** Validation API response (subset). `amount` is a decimal string in taka. */
    export interface SSLCommerzValidationResponse {
        status?: string;
        tran_id?: string;
        val_id?: string;
        amount?: string;
        currency?: string;
    }

    export default class SSLCommerzPayment {
        constructor(storeId: string, storePassword: string, isLive?: boolean);
        init(data: Record<string, unknown>): Promise<SSLCommerzInitResponse>;
        validate(data: { val_id: string }): Promise<SSLCommerzValidationResponse>;
    }
}
