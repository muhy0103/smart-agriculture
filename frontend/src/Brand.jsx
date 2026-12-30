export const farmName = '鹈鹕农场'

export default function Brand() {
  return <span className="brand">
    <img src="/pelican.png" alt="" width="44" height="44"/>
    <span>{farmName}</span>
  </span>
}
