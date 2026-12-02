export interface User {
    user: string;
    email: string;
    resetPassword: boolean;
    roles: string[];
    canLogout: boolean;
    
    _cantDelete: string;
    _changed: boolean;
    _deleting: boolean;
}
