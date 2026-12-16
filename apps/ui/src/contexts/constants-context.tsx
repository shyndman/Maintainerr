import {
  type MediaItemType,
  type MediaType,
  type RulePossibility,
} from '@maintainerr/contracts'

export interface IConstants {
  applications: IApplication[] | null
}
export interface IApplication {
  id: number
  name: string
  mediaType: MediaType
  props: IProperty[]
}
export interface IProperty {
  id: number
  name: string
  humanName: string
  description?: string
  mediaType: MediaType
  type: IPropertyType
  showType?: MediaItemType[]
}

export interface IPropertyType {
  key: string
  possibilities: RulePossibility[]
  humanName?: string
}
