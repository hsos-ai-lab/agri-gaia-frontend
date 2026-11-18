// SPDX-FileCopyrightText: 2024 Osnabrück University of Applied Sciences
// SPDX-FileContributor: Andreas Schliebitz
// SPDX-FileContributor: Henri Graf
// SPDX-FileContributor: Jonas Tüpker
// SPDX-FileContributor: Lukas Hesse
// SPDX-FileContributor: Maik Fruhner
// SPDX-FileContributor: Prof. Dr.-Ing. Heiko Tapken
// SPDX-FileContributor: Tobias Wamhof
//
// SPDX-License-Identifier: MIT

import { useState } from 'react';

import { httpUpload } from '../../api';
import useKeycloak from '../../contexts/KeycloakContext';

import LoadingButton from '@mui/lab/LoadingButton';
import Tooltip from '@mui/material/Tooltip';
import UploadIcon from '@mui/icons-material/Upload';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import prettyBytes from 'pretty-bytes';
import FileInput from '../common/FileInput';
import AlertSnackbar from '../common/AlertSnackbar';

import { MODELS_PATH } from '../../endpoints';

interface PushReport {
    branch: string;
    commit_id: string;
    commit_url: string;
    folder: string;
    folder_url: string;
    files: { path: string; size: number }[];
    warnings: string[];
}

export default function ({ modelId }: { modelId: number }) {
    const keycloak = useKeycloak();

    const [dialogOpen, setDialogOpen] = useState(false);
    const [gitlabToken, setGitlabToken] = useState('');
    const [attachments, setAttachments] = useState<FileList>();
    const [isPushing, setIsPushing] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | undefined>(undefined);
    const [report, setReport] = useState<PushReport>();

    const closeDialog = () => {
        setDialogOpen(false);
        setGitlabToken('');
        setAttachments(undefined);
        setReport(undefined);
    };

    const pushModel = async () => {
        setIsPushing(true);

        const formData = new FormData();
        formData.append('gitlab_token', gitlabToken);
        Array.from(attachments ?? []).forEach((file) => {
            formData.append('files', file, file.name);
        });

        httpUpload(keycloak, `${MODELS_PATH}/${modelId}/push-to-gitlab`, formData)
            .then((pushReport: PushReport) => {
                setGitlabToken('');
                setReport(pushReport);
            })
            .catch((error) => {
                setErrorMsg(error.body?.detail ?? 'Pushing the model to GitLab failed.');
            })
            .finally(() => {
                setIsPushing(false);
            });
    };

    return (
        <>
            <Tooltip title="Push to GitLab">
                <LoadingButton
                    color="primary"
                    aria-label="push to gitlab"
                    loading={isPushing}
                    onClick={() => setDialogOpen(true)}
                >
                    <UploadIcon />
                </LoadingButton>
            </Tooltip>
            <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="xs">
                <DialogTitle>{report ? 'Pushed to GitLab' : 'Push Model to GitLab'}</DialogTitle>
                {report ? (
                    <>
                        <DialogContent>
                            <DialogContentText>
                                Pushed {report.files.length} file(s) to{' '}
                                <Link href={report.folder_url} target="_blank" rel="noreferrer">
                                    {report.folder}
                                </Link>{' '}
                                on branch <b>{report.branch}</b> (commit{' '}
                                <Link href={report.commit_url} target="_blank" rel="noreferrer">
                                    {report.commit_id.slice(0, 8)}
                                </Link>
                                ).
                            </DialogContentText>
                            <List dense>
                                {report.files.map((file) => (
                                    <ListItem key={file.path} disableGutters>
                                        <ListItemText primary={file.path} secondary={prettyBytes(file.size)} />
                                    </ListItem>
                                ))}
                            </List>
                            {report.warnings.map((warning) => (
                                <Alert key={warning} severity="warning" sx={{ mt: 1 }}>
                                    {warning}
                                </Alert>
                            ))}
                        </DialogContent>
                        <DialogActions>
                            <Button onClick={closeDialog}>Close</Button>
                        </DialogActions>
                    </>
                ) : (
                    <>
                        <DialogContent>
                            <DialogContentText>
                                Enter a GitLab personal access token (with write_repository and write_package scope) for
                                the source ARC repository. It is used only for this request and is not stored. Don't
                                have one yet? See GitLab's guide on{' '}
                                <Link
                                    href="https://docs.gitlab.com/user/profile/personal_access_tokens/"
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    creating a personal access token
                                </Link>
                                .
                            </DialogContentText>
                            <TextField
                                autoFocus
                                margin="dense"
                                label="GitLab Token"
                                type="password"
                                fullWidth
                                variant="standard"
                                value={gitlabToken}
                                onChange={(e) => setGitlabToken(e.target.value)}
                                disabled={isPushing}
                            />
                            <Box mt={2}>
                                <FileInput text="Attach files" accept="" multiple={true} onChange={setAttachments} />
                            </Box>
                        </DialogContent>
                        <DialogActions>
                            <Button onClick={closeDialog} disabled={isPushing}>
                                Cancel
                            </Button>
                            <LoadingButton onClick={pushModel} loading={isPushing} disabled={!gitlabToken}>
                                Push
                            </LoadingButton>
                        </DialogActions>
                    </>
                )}
            </Dialog>
            <AlertSnackbar
                message={errorMsg}
                severity="error"
                open={!!errorMsg}
                onClose={() => setErrorMsg(undefined)}
            />
        </>
    );
}
