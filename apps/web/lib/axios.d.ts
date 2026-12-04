import "axios";

declare module "axios" {   // This code is a TypeScript declaration file that extends the AxiosRequestConfig interface from the axios library. It adds two optional properties to the interface: skipAuthRefresh and _retry. The skipAuthRefresh property is a boolean that indicates whether to skip refreshing the authentication token for a request, while the _retry property is a boolean that indicates whether the request has already been retried. This allows developers to customize the behavior of Axios requests in their applications.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
  export interface AxiosRequestConfig<D = any> {
    skipAuthRefresh?: boolean;
    _retry?: boolean;
  }
}