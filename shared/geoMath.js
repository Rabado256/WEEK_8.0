const EARTH_RADIUS_KM = 6371.0088;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function wrapLongitude(value) {
  return ((((value + 180) % 360) + 360) % 360) - 180;
}

export function boundingBox(lat, lon, radiusKm) {
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.max(Math.abs(Math.cos(toRadians(lat))), 1e-6);
  const lonDelta = radiusKm / (111.32 * cosLat);

  if (lonDelta >= 180) {
    return {
      minLat: Math.max(-90, lat - latDelta),
      maxLat: Math.min(90, lat + latDelta),
      minLon: -180,
      maxLon: 180,
      wraps: false,
    };
  }

  const minLonRaw = lon - lonDelta;
  const maxLonRaw = lon + lonDelta;
  return {
    minLat: Math.max(-90, lat - latDelta),
    maxLat: Math.min(90, lat + latDelta),
    minLon: wrapLongitude(minLonRaw),
    maxLon: wrapLongitude(maxLonRaw),
    wraps: minLonRaw < -180 || maxLonRaw > 180,
  };
}
