
import type {
  BackendAssessmentSection,
  MentorAssignedFacility,
} from '../data/assessment-backend.types'

import AssessmentSectionRenderer from './AssessmentSectionRenderer'

import FacilityProfileSection from '../sections/FacilityProfile/FacilityProfileSection'
import HumanResourcesSection from '../sections/HumanResources/HumanResourcesSection'
import EquipmentAndSuppliesSection from '../sections/EquipmentAndSupplies/EquipmentAndSuppliesSection'
import ReferralSection from '../sections/Referral/ReferralSection'
import DrugsSection from '../sections/Drugs/DrugsSection'
import OtherEssentialServicesSection from '../sections/OtherEssentialServices/OtherEssentialServicesSection'
import SignalFunctionCapacitySection from '../sections/SignalFunctionCapacity/SignalFunctionCapacitySection'
import MentorshipProcessSection from '../sections/MentorshipProcess/MentorshipProcessSection'
import DataSection from '../sections/Data/DataSection'
import InfectionPreventionAndControlSection from '../sections/InfectionPreventionAndControl/InfectionPreventionAndControlSection'
import ExitQuestionnaireSection from '../sections/ExitQuestionnaire/ExitQuestionnaireSection'

interface AssessmentSectionDispatcherProps {
  section: BackendAssessmentSection
  answers: Record<string, unknown>
  onAnswerChange: (questionId: string, answer: unknown) => void
  facility?: MentorAssignedFacility
  readOnly: boolean
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export default function AssessmentSectionDispatcher({
  section,
  answers,
  onAnswerChange,
  facility,
  readOnly,
}: AssessmentSectionDispatcherProps) {
  const sectionIdentifier = normalize(`${section.code} ${section.title}`)

  const props = {
    section,
    answers,
    onAnswerChange,
    readOnly,
  }

  if (sectionIdentifier.includes('facilityprofile')) {
    return <FacilityProfileSection {...props} facility={facility} />
  }

  if (sectionIdentifier.includes('humanresource')) {
    return <HumanResourcesSection {...props} />
  }

  if (sectionIdentifier.includes('equipmentandsuppl')) {
    return <EquipmentAndSuppliesSection {...props} />
  }

  if (sectionIdentifier.includes('referral')) {
    return <ReferralSection {...props} />
  }

  if (sectionIdentifier.includes('drug')) {
    return <DrugsSection {...props} />
  }

  if (sectionIdentifier.includes('otheressentialservice')) {
    return <OtherEssentialServicesSection {...props} />
  }

  if (sectionIdentifier.includes('signalfunctioncapacity')) {
    return <SignalFunctionCapacitySection {...props} />
  }

  if (sectionIdentifier.includes('mentorshipprocess')) {
    return <MentorshipProcessSection {...props} />
  }

  if (sectionIdentifier.includes('data')) {
    return <DataSection {...props} />
  }

  if (
    sectionIdentifier.includes('infectionprevention') ||
    sectionIdentifier.includes('infectioncontrol')
  ) {
    return <InfectionPreventionAndControlSection {...props} />
  }

  if (sectionIdentifier.includes('exitquestionnaire')) {
    return <ExitQuestionnaireSection {...props} />
  }

  return (
    <AssessmentSectionRenderer
      {...props}
      facility={facility}
    />
  )
}
