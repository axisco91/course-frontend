// TracingsModal.tsx
import React, { ReactElement, Ref, forwardRef, useCallback, useEffect, useState } from 'react'
import {
  Box,
  Dialog,
  DialogContent,
  Fade,
  IconButton,
  Tab,
  Tabs,
  Typography,
  ToggleButton,
  ToggleButtonGroup
} from '@mui/material'
import type { FadeProps } from '@mui/material/Fade'
import { styled } from '@mui/material/styles'
import Icon from 'src/@core/components/icon'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from 'src/reducers/types/types'
import { useTranslation } from 'react-i18next'
import TracingsGeneralTab from './TracingsGeneralTab'
import StudentsGeneralTab from 'src/views/students/StudentsGeneralTab'
import CompaniesGeneralTab from 'src/views/companies/CompaniesGeneralTab'
import { getAdvisors, getCollaborators, getCompanies, getPopulations } from 'src/api/api'
import { companyActions } from 'src/reducers/company/CompanyReducer'
import { populationActions } from 'src/reducers/general/PopulationReducer'
import { advisorActions } from 'src/reducers/advisors/AdvisorReducer'
import { collaboratorActions } from 'src/reducers/users/CollaboratorReducer'

// ✅ Usa tus componentes reales de Tracings

type Mode = 'view' | 'edit' | 'create'

// Transition
const Transition = forwardRef(function Transition(props: FadeProps & { children: ReactElement }, ref: Ref<unknown>) {
  return <Fade ref={ref} {...props} />
})

const CustomCloseButton = styled(IconButton)(({ theme }) => ({
  top: 0,
  right: 0,
  color: 'grey.500',
  position: 'absolute',
  boxShadow: theme.shadows[2],
  transform: 'translate(10px, -10px)',
  borderRadius: theme.shape.borderRadius,
  backgroundColor: `${theme.palette.background.paper} !important`,
  transition: 'transform 0.25s ease-in-out, box-shadow 0.25s ease-in-out',
  '&:hover': {
    transform: 'translate(7px, -5px)'
  }
}))

type TabPanelProps = {
  value: number
  index: number
  children: React.ReactNode
}

function TabPanel({ value, index, children }: TabPanelProps) {
  return <Box sx={{ pt: 4, display: value === index ? 'block' : 'none' }}>{children}</Box>
}

interface TracingsModalProps {
  open: boolean
  onClose: () => void
  mode: Mode
  tracingId?: number | null
}

const TracingsModal: React.FC<TracingsModalProps> = ({ open, onClose, mode, tracingId = null }) => {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const [tab, setTab] = useState(0)
  const [tracingName, setTracingName] = useState('')
  const [studentId, setStudentId] = useState<number | null>(null)
  const [companyId, setCompanyId] = useState<number | null>(null)

  const userPermissions = useSelector((state: RootState) => state.auth.permissions)
  const canUpdateTracing = Array.isArray(userPermissions) && userPermissions.includes('edit.tracings')
  const canReadStudents =
    Array.isArray(userPermissions) &&
    (userPermissions.includes('read.students') || userPermissions.includes('read.management'))
  const canUpdateStudent = Array.isArray(userPermissions) && userPermissions.includes('edit.students')
  const canReadCompanies =
    Array.isArray(userPermissions) &&
    (userPermissions.includes('read.companies') || userPermissions.includes('read.management'))
  const canUpdateCompany = Array.isArray(userPermissions) && userPermissions.includes('edit.companies')

  const companiesList = useSelector((s: RootState) => (s.company as any)?.companies ?? [])
  const populationsList = useSelector((s: RootState) => (s.population as any)?.populations ?? [])
  const advisorsList = useSelector((s: RootState) => (s.advisor as any)?.advisors ?? [])
  const collaboratorsList = useSelector((s: RootState) => (s.collaborator as any)?.collaborators ?? [])

  const [generalModeUi, setGeneralModeUi] = useState<Mode>(mode)
  const [studentModeUi, setStudentModeUi] = useState<Mode>(mode)
  const [companyModeUi, setCompanyModeUi] = useState<Mode>(mode)

  const isCreate = mode === 'create'
  const hasId = Boolean(tracingId)
  const studentTabEnabled = !isCreate && hasId && Boolean(studentId) && canReadStudents
  const companyTabEnabled = !isCreate && hasId && Boolean(companyId) && canReadCompanies

  // reset tab + name + ids when opening or changing
  useEffect(() => {
    if (!open) return
    setTab(0)
    setTracingName('')
    setStudentId(null)
    setCompanyId(null)
  }, [open, tracingId])

  // sync mode per tab
  useEffect(() => {
    if (mode === 'create') {
      setGeneralModeUi('create')
      setStudentModeUi('view')
      setCompanyModeUi('view')

      return
    }

    setGeneralModeUi(canUpdateTracing ? mode : 'view')
    setStudentModeUi(canUpdateStudent ? mode : 'view')
    setCompanyModeUi(canUpdateCompany ? mode : 'view')
  }, [open, mode, canUpdateTracing, canUpdateStudent, canUpdateCompany])

  // si alguna tab deja de estar disponible, fuerza tab General
  useEffect(() => {
    if (!open) return
    if (tab === 1 && !studentTabEnabled) setTab(0)
    if (tab === 2 && !companyTabEnabled) setTab(0)
  }, [open, studentTabEnabled, companyTabEnabled, tab])

  // carga catálogos auxiliares si no están en Redux (ej. al abrir desde /home)
  useEffect(() => {
    if (!open || isCreate) return
    if (!canReadStudents && !canReadCompanies) return

    let cancelled = false

    const ensureCatalogs = async () => {
      const tasks: Array<Promise<void>> = []

      if ((!Array.isArray(companiesList) || companiesList.length === 0) && canReadCompanies) {
        tasks.push(
          getCompanies({ show_inactive: 'false' }).then(res => {
            if (!cancelled) dispatch(companyActions.setCompanies?.(res.data?.data?.companies ?? []))
          })
        )
      }

      if ((!Array.isArray(populationsList) || populationsList.length === 0) && canReadCompanies) {
        tasks.push(
          getPopulations().then(res => {
            if (!cancelled) dispatch(populationActions.setPopulations?.(res.data?.data?.populations ?? []))
          })
        )
      }

      if ((!Array.isArray(advisorsList) || advisorsList.length === 0) && canReadCompanies) {
        tasks.push(
          getAdvisors({ show_inactive: 'false' }).then(res => {
            if (!cancelled) dispatch(advisorActions.setAdvisors?.(res.data?.data?.advisors ?? []))
          })
        )
      }

      if ((!Array.isArray(collaboratorsList) || collaboratorsList.length === 0) && canReadCompanies) {
        tasks.push(
          getCollaborators({}).then(res => {
            if (!cancelled) dispatch(collaboratorActions.setCollaborators?.(res.data?.data?.collaborators ?? []))
          })
        )
      }

      if (tasks.length > 0) {
        await Promise.allSettled(tasks)
      }
    }

    ensureCatalogs()

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isCreate, canReadStudents, canReadCompanies, dispatch])

  const effectiveGeneralMode: Mode = isCreate ? 'create' : canUpdateTracing ? generalModeUi : 'view'
  const effectiveStudentMode: Mode = canUpdateStudent ? studentModeUi : 'view'
  const effectiveCompanyMode: Mode = canUpdateCompany ? companyModeUi : 'view'

  const handleLoaded = useCallback((tr: any) => {
    // ✅ Tracing title (ajusta el campo a tu modelo real)
    setTracingName(`${tr?.name ?? tr?.title ?? ''}`.trim())
    const nextStudentId = tr?.student_id ?? tr?.student?.id ?? null
    const nextCompanyId = tr?.company_id ?? tr?.company?.id ?? null
    setStudentId(nextStudentId ? Number(nextStudentId) : null)
    setCompanyId(nextCompanyId ? Number(nextCompanyId) : null)
  }, [])

  const currentTabCanUpdate = tab === 0 ? canUpdateTracing : tab === 1 ? canUpdateStudent : canUpdateCompany
  const currentTabMode =
    tab === 0 ? effectiveGeneralMode : tab === 1 ? effectiveStudentMode : effectiveCompanyMode

  const handleTabModeChange = (val: Mode) => {
    if (tab === 0) setGeneralModeUi(val)
    else if (tab === 1) setStudentModeUi(val)
    else if (tab === 2) setCompanyModeUi(val)
  }

  return (
    <Dialog
      fullWidth
      open={open}
      maxWidth='lg'
      scroll='body'
      onClose={onClose}
      TransitionComponent={Transition}
      sx={{ '& .MuiDialog-paper': { overflow: 'visible' } }}
    >
      <CustomCloseButton onClick={onClose}>
        <Icon icon='tabler:x' fontSize={18} />
      </CustomCloseButton>

      <DialogContent sx={{ pt: 6 }}>
        <Box sx={{ mb: 4, display: 'flex', justifyContent: 'center' }}>
          <Typography variant='h5' sx={{ fontWeight: 700 }}>
            {isCreate ? t('New Tracing') : tracingName || t('Tracing')}
          </Typography>
        </Box>

        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tab label={t('General')} />
          <Tab label={t('Student')} disabled={!studentTabEnabled} />
          <Tab label={t('Company')} disabled={!companyTabEnabled} />
        </Tabs>

        {/* ✅ Toggle en cada pestaña (no en create) */}
        {!isCreate && (
          <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center' }}>
            <ToggleButtonGroup
              exclusive
              size='small'
              value={currentTabMode === 'edit' ? 'edit' : 'view'}
              onChange={(_, val) => {
                if (!val) return
                handleTabModeChange(val as Mode)
              }}
              disabled={!currentTabCanUpdate}
            >
              <ToggleButton value='view'>{t('Only see')}</ToggleButton>
              <ToggleButton value='edit'>{t('Edit')}</ToggleButton>
            </ToggleButtonGroup>
          </Box>
        )}

        <TabPanel value={tab} index={0}>
          <TracingsGeneralTab
            open={open}
            mode={effectiveGeneralMode}
            tracingId={tracingId ?? null}
            onClose={onClose}
            onLoaded={handleLoaded}
          />
        </TabPanel>

        <TabPanel value={tab} index={1}>
          {studentTabEnabled && (
            <StudentsGeneralTab
              open={open}
              mode={effectiveStudentMode}
              studentId={studentId}
              onClose={onClose}
            />
          )}
        </TabPanel>

        <TabPanel value={tab} index={2}>
          {companyTabEnabled && (
            <CompaniesGeneralTab
              open={open}
              mode={effectiveCompanyMode}
              companyId={companyId}
              onClose={onClose}
            />
          )}
        </TabPanel>
      </DialogContent>
    </Dialog>
  )
}

export default TracingsModal
