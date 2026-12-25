export const MAINTENANCE_PATH = "/mantenimiento";

export function isMaintenancePath(pathname: string): boolean {
  return pathname === MAINTENANCE_PATH || pathname.startsWith(`${MAINTENANCE_PATH}/`);
}

export function shouldRedirectToMaintenance(pathname: string): boolean {
  return !isMaintenancePath(pathname);
}
